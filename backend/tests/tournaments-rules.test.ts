import { describe, expect, it } from "vitest";
import { advanceWinner, generateBracket } from "@/lib/tournaments/bracket";
import {
  canRegisterTournament,
  canStartTournament,
  canWithdrawTournament,
  groupTournaments,
  planTournamentResult,
  winnerIdFromGame,
  type TournamentLike,
} from "@/lib/tournaments/rules";
import type { GameState } from "@/lib/games/types";

const now = new Date("2026-11-27T12:00:00.000Z");
const future = new Date("2026-11-28T12:00:00.000Z");
const past = new Date("2026-11-26T12:00:00.000Z");

function tournament(overrides: Partial<TournamentLike> = {}): TournamentLike {
  return {
    status: "open",
    maxPlayers: 4,
    players: ["p1", "p2"],
    startsAt: future,
    matches: [],
    ...overrides,
  };
}

function game(overrides: Partial<GameState> = {}): GameState {
  return {
    id: "game-1",
    mode: "online",
    code: "ABC234",
    board: Array(9).fill(null),
    turn: "X",
    startMark: "X",
    status: "finished",
    result: "X",
    winningLine: [0, 1, 2],
    playerX: "p1",
    playerO: "p4",
    players: {
      X: { id: "p1", name: "p1", level: 1, isComputer: false },
      O: { id: "p4", name: "p4", level: 1, isComputer: false },
    },
    you: null,
    aiDifficulty: null,
    finishedReason: "line",
    version: 5,
    turnDeadline: null,
    tournamentId: "tournament-1",
    updatedAt: now.toISOString(),
    ...overrides,
  };
}

describe("registration rules", () => {
  it("allows a registered player to join before the start while seats remain", () => {
    expect(canRegisterTournament(tournament(), { _id: "p3", isGuest: false }, now)).toEqual({
      ok: true,
    });
  });

  it("rejects guests, duplicates, closed registration, started and full tournaments", () => {
    expect(canRegisterTournament(tournament(), { _id: "p3", isGuest: true }, now)).toEqual({
      ok: false,
      reason: "GUEST",
    });
    expect(canRegisterTournament(tournament(), { _id: "p1", isGuest: false }, now)).toEqual({
      ok: false,
      reason: "ALREADY_REGISTERED",
    });
    expect(canRegisterTournament(tournament({ status: "running" }), { _id: "p3" }, now)).toEqual({
      ok: false,
      reason: "NOT_OPEN",
    });
    expect(canRegisterTournament(tournament({ startsAt: past }), { _id: "p3" }, now)).toEqual({
      ok: false,
      reason: "STARTED",
    });
    expect(
      canRegisterTournament(tournament({ players: ["p1", "p2", "p3", "p4"] }), { _id: "p5" }, now),
    ).toEqual({ ok: false, reason: "FULL" });
  });
});

describe("withdrawal rules", () => {
  it("allows a registered player to withdraw before the start", () => {
    expect(canWithdrawTournament(tournament(), { _id: "p2" }, now)).toEqual({ ok: true });
  });

  it("rejects strangers, started and already running tournaments", () => {
    expect(canWithdrawTournament(tournament(), { _id: "p9" }, now)).toEqual({
      ok: false,
      reason: "NOT_REGISTERED",
    });
    expect(canWithdrawTournament(tournament({ startsAt: past }), { _id: "p2" }, now)).toEqual({
      ok: false,
      reason: "STARTED",
    });
    expect(canWithdrawTournament(tournament({ status: "running" }), { _id: "p2" }, now)).toEqual({
      ok: false,
      reason: "NOT_OPEN",
    });
  });
});

describe("start rules", () => {
  it("starts an open tournament with at least two players and no bracket", () => {
    expect(canStartTournament(tournament())).toEqual({ ok: true });
  });

  it("rejects too few players, a second start and non-open tournaments", () => {
    expect(canStartTournament(tournament({ players: ["p1"] }))).toEqual({
      ok: false,
      reason: "TOO_FEW_PLAYERS",
    });
    expect(canStartTournament(tournament({ matches: generateBracket(["p1", "p2"]) }))).toEqual({
      ok: false,
      reason: "ALREADY_STARTED",
    });
    expect(canStartTournament(tournament({ status: "finished" }))).toEqual({
      ok: false,
      reason: "NOT_OPEN",
    });
  });
});

describe("tournament listing", () => {
  it("groups tournaments by status", () => {
    const groups = groupTournaments([
      { id: "a", status: "open" },
      { id: "b", status: "running" },
      { id: "c", status: "finished" },
      { id: "d", status: "cancelled" },
    ]);
    expect(groups.upcoming.map((x) => x.id)).toEqual(["a"]);
    expect(groups.running.map((x) => x.id)).toEqual(["b"]);
    expect(groups.finished.map((x) => x.id)).toEqual(["c", "d"]);
  });
});

describe("finished tournament games", () => {
  it("maps the winning mark to the player id", () => {
    expect(winnerIdFromGame(game())).toBe("p1");
    expect(winnerIdFromGame(game({ result: "O" }))).toBe("p4");
    expect(winnerIdFromGame(game({ result: "draw" }))).toBeNull();
    expect(winnerIdFromGame(game({ status: "in_progress" }))).toBeNull();
  });

  it("replays the same pairing after a draw", () => {
    const bracket = generateBracket(["p1", "p2", "p3", "p4"]);
    const first = bracket.find((m) => m.round === 1 && m.index === 0);
    if (first) first.gameId = "game-1";
    const plan = planTournamentResult(bracket, game({ result: "draw" }));
    expect(plan.kind).toBe("replay");
    if (plan.kind === "replay") expect(plan.players).toEqual(["p1", "p4"]);
  });

  it("advances a winner into a ready next match", () => {
    let bracket = generateBracket(["p1", "p2", "p3", "p4"]);
    bracket = advanceWinner(bracket, 1, 1, "p2").matches;
    const first = bracket.find((m) => m.round === 1 && m.index === 0);
    if (first) first.gameId = "game-1";

    const plan = planTournamentResult(bracket, game());
    expect(plan.kind).toBe("advance");
    if (plan.kind === "advance") {
      expect(plan.winner).toBe("p1");
      expect(plan.champion).toBeNull();
      expect(plan.next).toMatchObject({ round: 2, index: 0, a: "p1", b: "p2" });
      expect(plan.matches.find((m) => m.round === 2 && m.index === 0)?.a).toBe("p1");
    }
  });

  it("detects a champion after the final", () => {
    const bracket = generateBracket(["p1", "p2"]);
    const first = bracket[0];
    first.gameId = "game-1";

    const plan = planTournamentResult(bracket, game({ playerX: "p1", playerO: "p2", result: "O" }));
    expect(plan.kind).toBe("advance");
    if (plan.kind === "advance") {
      expect(plan.champion).toBe("p2");
      expect(plan.next).toBeNull();
    }
  });

  it("ignores games with no match, a stranger winner or a recorded result", () => {
    const bracket = generateBracket(["p1", "p2", "p3", "p4"]);
    const first = bracket.find((m) => m.round === 1 && m.index === 0);
    if (first) first.gameId = "game-1";

    expect(planTournamentResult(generateBracket(["p1", "p2"]), game())).toMatchObject({
      kind: "ignore",
      reason: "NO_MATCH",
    });
    expect(planTournamentResult(bracket, game({ playerX: "p9", result: "X" }))).toMatchObject({
      kind: "ignore",
      reason: "STRANGER",
    });
    if (first) first.winner = "p1";
    expect(planTournamentResult(bracket, game())).toMatchObject({
      kind: "ignore",
      reason: "ALREADY_RECORDED",
    });
  });
});
