import { beforeEach, describe, expect, it, vi } from "vitest";
import type { FinishedGame, GameState } from "@/lib/games/types";
import { outcomeFor, playerOutcomes, recordGameResult } from "@/lib/stats/record";
import { Game } from "@/models/Game";
import { User } from "@/models/User";

vi.mock("@/lib/db/mongodb", () => ({ connectToDatabase: vi.fn(async () => {}) }));
vi.mock("@/models/Game", () => ({ Game: { updateOne: vi.fn() } }));
vi.mock("@/models/User", () => ({ User: { findOneAndUpdate: vi.fn() } }));

const X_ID = "65f000000000000000000001";
const O_ID = "65f000000000000000000002";
const GAME_ID = "65f0000000000000000000aa";

const human = (id: string, name: string) => ({ id, name, level: 1, isComputer: false });

const base: GameState = {
  id: GAME_ID,
  mode: "online",
  code: "ABC123",
  board: Array(9).fill(null),
  turn: "X",
  startMark: "X",
  status: "finished",
  result: "X",
  winningLine: [0, 1, 2],
  playerX: X_ID,
  playerO: O_ID,
  players: { X: human(X_ID, "Alice"), O: human(O_ID, "Bob") },
  you: "X",
  finishedReason: "line",
  version: 5,
  turnDeadline: null,
  tournamentId: null,
  aiDifficulty: null,
  updatedAt: "2026-11-27T00:00:00.000Z",
};
const xWins = base as FinishedGame;

describe("outcomeFor", () => {
  it("gives a win, a loss or a draw", () => {
    expect(outcomeFor("X", "X")).toBe("win");
    expect(outcomeFor("X", "O")).toBe("loss");
    expect(outcomeFor("draw", "X")).toBe("draw");
  });
});

describe("playerOutcomes (REQ-STATS-5)", () => {
  it("gives the winner a win and the loser a loss", () => {
    expect(playerOutcomes(base)).toEqual([
      { userId: X_ID, mark: "X", outcome: "win" },
      { userId: O_ID, mark: "O", outcome: "loss" },
    ]);
  });

  it("gives both players a draw", () => {
    expect(playerOutcomes({ ...base, result: "draw" }).map((p) => p.outcome)).toEqual([
      "draw",
      "draw",
    ]);
  });

  it("counts only the human in an AI game", () => {
    const ai: GameState = {
      ...base,
      mode: "ai",
      result: "O",
      playerO: null,
      players: {
        X: human(X_ID, "Alice"),
        O: { id: null, name: "Computer", level: null, isComputer: true },
      },
    };
    expect(playerOutcomes(ai)).toEqual([{ userId: X_ID, mark: "X", outcome: "loss" }]);
  });

  it("counts tournament games", () => {
    const tournamentGame: GameState = { ...base, tournamentId: "t1" };
    expect(playerOutcomes(tournamentGame)).toHaveLength(2);
  });

  it("ignores aborted and unfinished games", () => {
    expect(playerOutcomes({ ...base, status: "aborted" })).toEqual([]);
    expect(playerOutcomes({ ...base, status: "in_progress", result: null })).toEqual([]);
  });
});

function userBefore(wins: number | null) {
  const doc = wins === null ? null : { stats: { wins } };
  return { select: () => ({ lean: async () => doc }) };
}

describe("recordGameResult (REQ-LEVEL-2, REQ-LEVEL-4, NFR-11)", () => {
  beforeEach(() => vi.clearAllMocks());

  it("does nothing when the game was already recorded", async () => {
    vi.mocked(Game.updateOne).mockResolvedValue({ modifiedCount: 0 } as never);

    await expect(recordGameResult(xWins)).resolves.toEqual([]);
    expect(User.findOneAndUpdate).not.toHaveBeenCalled();
  });

  it("marks the game atomically, then adds one win and one loss", async () => {
    vi.mocked(Game.updateOne).mockResolvedValue({ modifiedCount: 1 } as never);
    vi.mocked(User.findOneAndUpdate).mockReturnValue(userBefore(3) as never);

    await recordGameResult(xWins);

    const [filter, update] = vi.mocked(Game.updateOne).mock.calls[0];
    expect(String((filter as unknown as { _id: unknown })._id)).toBe(GAME_ID);
    expect(filter).toMatchObject({ statsRecorded: { $ne: true } });
    expect(update).toEqual({ $set: { statsRecorded: true } });

    const calls = vi.mocked(User.findOneAndUpdate).mock.calls;
    expect(calls).toHaveLength(2);
    expect(calls[0][0]).toMatchObject({ isGuest: { $ne: true } });
    // Lifetime stats and the leaderboard season both count the game (REQ-ADMIN-6).
    expect(calls[0][1]).toEqual({ $inc: { "stats.wins": 1, "season.wins": 1 } });
    expect(calls[1][1]).toEqual({ $inc: { "stats.losses": 1, "season.losses": 1 } });
  });

  it("returns the players who reached a new level", async () => {
    vi.mocked(Game.updateOne).mockResolvedValue({ modifiedCount: 1 } as never);
    vi.mocked(User.findOneAndUpdate)
      .mockReturnValueOnce(userBefore(19) as never) // X: 19 -> 20 wins, level 1 -> 2
      .mockReturnValueOnce(userBefore(19) as never); // O lost, no new level

    await expect(recordGameResult(xWins)).resolves.toEqual([X_ID]);
  });

  it("skips guests (the update matches nothing)", async () => {
    vi.mocked(Game.updateOne).mockResolvedValue({ modifiedCount: 1 } as never);
    vi.mocked(User.findOneAndUpdate).mockReturnValue(userBefore(null) as never);

    await expect(recordGameResult(xWins)).resolves.toEqual([]);
  });
});
