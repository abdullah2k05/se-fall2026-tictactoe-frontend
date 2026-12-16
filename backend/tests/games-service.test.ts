import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api/errors";
import {
  canJoinGame,
  canResign,
  chooseSeat,
  nextStarterForAi,
  nextStarterForPair,
  resignation,
  uniqueGameCode,
} from "@/lib/games/service";
import { toGameState } from "@/lib/games/types";
import { Game } from "@/models/Game";

vi.mock("@/lib/db/mongodb", () => ({ connectToDatabase: vi.fn(async () => {}) }));
vi.mock("@/models/Game", () => ({ Game: { findOne: vi.fn() } }));

const X_ID = "65f000000000000000000001";
const O_ID = "65f000000000000000000002";

function lastGame(result: unknown) {
  const chain = {
    select: vi.fn(),
    sort: vi.fn(),
    lean: vi.fn(async () => result),
  };
  chain.select.mockReturnValue(chain);
  chain.sort.mockReturnValue(chain);
  vi.mocked(Game.findOne).mockReturnValue(chain as never);
  return chain;
}

beforeEach(() => vi.clearAllMocks());

describe("alternating first turn", () => {
  it("flips the starter of the most recent game between two players", async () => {
    lastGame({ startMark: "X" });
    await expect(nextStarterForPair(X_ID, O_ID)).resolves.toBe("O");
    expect(Game.findOne).toHaveBeenCalledWith(
      expect.objectContaining({ mode: "online", status: { $ne: "waiting" } }),
    );

    lastGame({ moves: [{ mark: "O" }], turn: "X" });
    await expect(nextStarterForPair(X_ID, O_ID)).resolves.toBe("X");
  });

  it("flips the starter of the last AI game and starts with O when there is none", async () => {
    lastGame(null);
    await expect(nextStarterForAi(X_ID)).resolves.toBe("O");

    lastGame({ startMark: "O" });
    await expect(nextStarterForAi(X_ID)).resolves.toBe("X");
  });
});

describe("chooseSeat", () => {
  it("makes the creator X by default", () => {
    expect(chooseSeat()).toEqual({ creator: "X", opponent: "O" });
  });

  it("lets the creator play O with playAs or the legacy mark field", () => {
    expect(chooseSeat({ playAs: "O" })).toEqual({ creator: "O", opponent: "X" });
    expect(chooseSeat({ mark: "O" })).toEqual({ creator: "O", opponent: "X" });
    expect(chooseSeat({ playAs: "X", mark: "O" })).toEqual({ creator: "X", opponent: "O" });
  });
});

describe("uniqueGameCode", () => {
  it("retries when a code is already taken", async () => {
    const codes = ["AAA222", "BBB333"];
    const taken = new Set(["AAA222"]);
    const exists = (code: string) => taken.has(code);
    await expect(uniqueGameCode(exists, () => codes.shift()!)).resolves.toBe("BBB333");
  });

  it("gives up with CONFLICT after the attempt limit", async () => {
    await expect(
      uniqueGameCode(
        () => true,
        () => "AAA222",
        3,
      ),
    ).rejects.toMatchObject({
      code: "CONFLICT",
    } satisfies Partial<ApiError>);
  });
});

describe("canJoinGame", () => {
  const game = { status: "waiting", playerX: "u1", playerO: null };

  it("gives the empty seat to a new player", () => {
    expect(canJoinGame(game, "u2")).toEqual({ ok: true, seat: "O" });
    expect(canJoinGame({ ...game, playerX: null, playerO: "u2" }, "u1")).toEqual({
      ok: true,
      seat: "X",
    });
  });

  it("refuses a user who is already in the game", () => {
    expect(canJoinGame(game, "u1")).toEqual({ ok: false, reason: "ALREADY_JOINED" });
    expect(canJoinGame({ ...game, playerO: "u2" }, "u2")).toEqual({
      ok: false,
      reason: "ALREADY_JOINED",
    });
  });

  it("refuses full games and games that have started or ended", () => {
    expect(canJoinGame({ ...game, playerO: "u2" }, "u3")).toEqual({ ok: false, reason: "FULL" });
    expect(canJoinGame({ ...game, status: "in_progress" }, "u3")).toEqual({
      ok: false,
      reason: "NOT_WAITING",
    });
    expect(canJoinGame({ ...game, status: "finished" }, "u3")).toEqual({
      ok: false,
      reason: "NOT_WAITING",
    });
  });
});

describe("resignation", () => {
  it("allows only players of an in-progress game", () => {
    const game = { status: "in_progress", playerX: "u1", playerO: "u2" };
    expect(canResign(game, "u1")).toEqual({ ok: true, mark: "X" });
    expect(canResign(game, "u2")).toEqual({ ok: true, mark: "O" });
    expect(canResign(game, "u3")).toEqual({ ok: false, reason: "NOT_A_PLAYER" });
    expect(canResign({ ...game, status: "finished" }, "u1")).toEqual({
      ok: false,
      reason: "NOT_IN_PROGRESS",
    });
  });

  it("makes the other player the winner and records the reason and time", () => {
    const now = new Date("2026-11-27T12:00:00.000Z");
    expect(resignation("X", now)).toEqual({
      status: "finished",
      result: "O",
      finishedReason: "resign",
      finishedAt: now,
    });
    expect(resignation("O", now).result).toBe("X");
  });
});

describe("toGameState shared contract", () => {
  const doc = {
    _id: { toString: () => "g1" },
    mode: "online" as const,
    code: "ABC234",
    board: Array<"X" | "O" | null>(9).fill(null),
    status: "in_progress" as const,
    turn: "X" as const,
    startMark: "X" as const,
    playerX: { toString: () => "u1" },
    playerO: { toString: () => "u2" },
    version: 4,
    finishedReason: null,
    turnDeadline: new Date("2026-11-27T12:01:00.000Z"),
    tournament: { toString: () => "t1" },
    updatedAt: new Date("2026-11-27T12:00:00.000Z"),
  };

  it("exposes seats, viewer, version, deadline and tournament id", () => {
    const state = toGameState(doc, "u2");
    expect(state.you).toBe("O");
    expect(state.startMark).toBe("X");
    expect(state.version).toBe(4);
    expect(state.turnDeadline).toBe("2026-11-27T12:01:00.000Z");
    expect(state.tournamentId).toBe("t1");
    expect(state.players.X).toMatchObject({ id: "u1", isComputer: false });
    expect(state.players.O).toMatchObject({ id: "u2", isComputer: false });
    expect(toGameState(doc, "spectator").you).toBeNull();
  });

  it("shows the computer in the empty seat of an AI game", () => {
    const ai = {
      ...doc,
      mode: "ai" as const,
      code: null,
      playerO: null,
      aiDifficulty: "hard" as const,
      tournament: null,
    };
    const state = toGameState(ai, "u1");
    expect(state.you).toBe("X");
    expect(state.players.O).toMatchObject({ id: null, isComputer: true });
  });
});
