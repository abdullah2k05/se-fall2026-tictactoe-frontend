import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { adaptivePollInterval, pollGame } from "@/lib/games/poll";
import { PlayerCache } from "@/lib/games/players";
import type { GameState } from "@/lib/games/types";

function state(overrides: Partial<GameState> = {}): GameState {
  return {
    id: "g1",
    mode: "online",
    code: "ABC234",
    board: Array(9).fill(null),
    turn: "X",
    startMark: "X",
    status: "in_progress",
    result: null,
    winningLine: null,
    playerX: "u1",
    playerO: "u2",
    players: { X: null, O: null },
    you: "X",
    aiDifficulty: null,
    finishedReason: null,
    version: 0,
    turnDeadline: null,
    tournamentId: null,
    updatedAt: new Date(0).toISOString(),
    ...overrides,
  };
}

describe("adaptivePollInterval", () => {
  it("polls fast while waiting for the opponent's move", () => {
    expect(adaptivePollInterval(state({ turn: "O", you: "X" }))).toBe(500);
  });

  it("polls more slowly on your own turn, for spectators it stays fast", () => {
    expect(adaptivePollInterval(state({ turn: "X", you: "X" }))).toBe(1500);
    expect(adaptivePollInterval(state({ you: null }))).toBe(500);
  });

  it("polls slowly in games against the computer (its reply comes with your move)", () => {
    expect(adaptivePollInterval(state({ mode: "ai" }))).toBe(2000);
  });

  it("uses one second before the first answer and while waiting for a second player", () => {
    expect(adaptivePollInterval(null)).toBe(1000);
    expect(adaptivePollInterval(state({ status: "waiting" }))).toBe(1000);
  });
});

describe("pollGame with an adaptive interval and refresh", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("chooses each delay from the latest game", async () => {
    const games = [state({ turn: "O" }), state({ turn: "X", version: 1 })];
    const fetchGame = vi.fn(async () => games[Math.min(fetchGame.mock.calls.length - 1, 1)]);
    const stop = pollGame({ fetchGame, onUpdate: vi.fn(), intervalMs: adaptivePollInterval });
    await vi.advanceTimersByTimeAsync(0);
    expect(fetchGame).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(500); // opponent's turn: 0.5 s
    expect(fetchGame).toHaveBeenCalledTimes(2);
    await vi.advanceTimersByTimeAsync(1000); // now my turn: 1.5 s, not yet
    expect(fetchGame).toHaveBeenCalledTimes(2);
    await vi.advanceTimersByTimeAsync(500);
    expect(fetchGame).toHaveBeenCalledTimes(3);
    stop();
  });

  it("refresh() polls right away, and once more if a request was already running", async () => {
    let resolve: (g: GameState) => void = () => {};
    const fetchGame = vi
      .fn<() => Promise<GameState>>()
      .mockImplementationOnce(() => new Promise((r) => (resolve = r)))
      .mockResolvedValue(state());
    const stop = pollGame({ fetchGame, onUpdate: vi.fn(), intervalMs: 10_000 });
    stop.refresh(); // arrives while the first request is still running
    expect(fetchGame).toHaveBeenCalledTimes(1);
    resolve(state());
    await vi.advanceTimersByTimeAsync(0);
    expect(fetchGame).toHaveBeenCalledTimes(2);
    stop.refresh();
    await vi.advanceTimersByTimeAsync(0);
    expect(fetchGame).toHaveBeenCalledTimes(3);
    stop();
    stop.refresh();
    await vi.advanceTimersByTimeAsync(0);
    expect(fetchGame).toHaveBeenCalledTimes(3);
  });
});

describe("PlayerCache", () => {
  it("keeps players for a few seconds and then forgets them", () => {
    let now = 0;
    const cache = new PlayerCache(15_000, () => now);
    cache.set({ id: "u1", name: "alice", level: 2, isComputer: false });
    expect(cache.get("u1")?.name).toBe("alice");
    now = 15_001;
    expect(cache.get("u1")).toBeNull();
  });

  it("can forget one player at once", () => {
    const cache = new PlayerCache();
    cache.set({ id: "u1", name: "alice", level: 1, isComputer: false });
    cache.delete("u1");
    expect(cache.get("u1")).toBeNull();
  });
});
