import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { onGameFinished, resetFinishedGames } from "@/lib/games/events";
import { pollGame } from "@/lib/games/poll";
import { toGameState, type GameState } from "@/lib/games/types";
import { recordGameResult } from "@/lib/stats/record";

vi.mock("@/lib/stats/record", () => ({ recordGameResult: vi.fn(async () => {}) }));

const base: GameState = {
  id: "g1",
  mode: "online",
  code: "ABC123",
  board: Array(9).fill(null),
  turn: "X",
  startMark: "X",
  status: "in_progress",
  result: null,
  winningLine: null,
  playerX: "u1",
  playerO: "u2",
  players: {
    X: { id: "u1", name: "Alice", level: 1, isComputer: false },
    O: { id: "u2", name: "Bob", level: 1, isComputer: false },
  },
  you: "X",
  finishedReason: null,
  version: 0,
  turnDeadline: null,
  tournamentId: null,
  aiDifficulty: null,
  updatedAt: "2026-11-27T00:00:00.000Z",
};
const finished: GameState = { ...base, status: "finished", result: "X", winningLine: [0, 1, 2] };

describe("pollGame", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("polls until the game is finished, then stops", async () => {
    const fetchGame = vi
      .fn<() => Promise<GameState>>()
      .mockResolvedValueOnce(base)
      .mockResolvedValueOnce(base)
      .mockResolvedValue(finished);
    const onUpdate = vi.fn();
    pollGame({ fetchGame, onUpdate, intervalMs: 1000 });

    await vi.advanceTimersByTimeAsync(10_000);
    expect(fetchGame).toHaveBeenCalledTimes(3);
    expect(onUpdate).toHaveBeenLastCalledWith(finished);
  });

  it("stops when asked, even between requests", async () => {
    const fetchGame = vi.fn(async () => base);
    const stop = pollGame({ fetchGame, onUpdate: vi.fn(), intervalMs: 1000 });
    await vi.advanceTimersByTimeAsync(2500);
    const calls = fetchGame.mock.calls.length;
    stop();
    await vi.advanceTimersByTimeAsync(10_000);
    expect(fetchGame).toHaveBeenCalledTimes(calls);
  });

  it("reports an error and keeps polling", async () => {
    const fetchGame = vi
      .fn<() => Promise<GameState>>()
      .mockRejectedValueOnce(new Error("offline"))
      .mockResolvedValue(finished);
    const onUpdate = vi.fn();
    const onError = vi.fn();
    pollGame({ fetchGame, onUpdate, onError, intervalMs: 1000 });

    await vi.advanceTimersByTimeAsync(1500);
    expect(onError).toHaveBeenCalledTimes(1);
    expect(onUpdate).toHaveBeenCalledWith(finished);
  });

  it("stops polling an aborted game", async () => {
    const aborted: GameState = { ...base, status: "aborted" };
    const fetchGame = vi.fn(async () => aborted);
    pollGame({ fetchGame, onUpdate: vi.fn(), intervalMs: 1000 });
    await vi.advanceTimersByTimeAsync(5000);
    expect(fetchGame).toHaveBeenCalledTimes(1);
  });
});

describe("onGameFinished", () => {
  beforeEach(() => {
    resetFinishedGames();
    vi.mocked(recordGameResult).mockClear();
  });

  it("records a finished game once", async () => {
    await onGameFinished(finished);
    await onGameFinished(finished);
    expect(recordGameResult).toHaveBeenCalledTimes(1);
    expect(recordGameResult).toHaveBeenCalledWith(finished);
  });

  it("ignores games that are not finished", async () => {
    await onGameFinished(base);
    await onGameFinished({ ...base, status: "aborted" });
    expect(recordGameResult).not.toHaveBeenCalled();
  });

  it("records a draw", async () => {
    await onGameFinished({ ...finished, id: "g2", result: "draw", winningLine: null });
    expect(recordGameResult).toHaveBeenCalledTimes(1);
  });

  it("lets a later call retry when saving failed", async () => {
    vi.mocked(recordGameResult).mockRejectedValueOnce(new Error("db down"));
    await expect(onGameFinished(finished)).rejects.toThrow("db down");
    await onGameFinished(finished);
    expect(recordGameResult).toHaveBeenCalledTimes(2);
  });
});

describe("toGameState", () => {
  it("maps a stored game to the API shape", () => {
    const state = toGameState({
      _id: { toString: () => "abc" },
      mode: "ai",
      board: ["X", null, null, null, "O", null, null, null, null],
      aiDifficulty: "hard",
      playerX: { toString: () => "u1" },
      updatedAt: new Date("2026-11-27T10:00:00Z"),
    });
    expect(state).toMatchObject({
      id: "abc",
      mode: "ai",
      code: null,
      turn: "X",
      status: "waiting",
      result: null,
      winningLine: null,
      playerX: "u1",
      playerO: null,
      aiDifficulty: "hard",
      updatedAt: "2026-11-27T10:00:00.000Z",
    });
  });
});
