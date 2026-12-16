import { describe, expect, it } from "vitest";
import {
  LAST_SEEN_WRITE_EVERY_MS,
  OFFLINE_AFTER_MS,
  RECONNECT_GRACE_MS,
  clockEnding,
  clockEndingUpdate,
  secondsLeft,
  shouldTouchLastSeen,
} from "@/lib/games/clock";
import { TURN_DURATION_MS } from "@/lib/games/turn";

const now = new Date("2026-12-01T10:00:00Z");
const ago = (ms: number) => new Date(now.getTime() - ms);
const later = (ms: number) => new Date(now.getTime() + ms);

describe("turn time limit", () => {
  it("is 30 seconds with a 60 second reconnection grace (D3)", () => {
    expect(TURN_DURATION_MS).toBe(30_000);
    expect(RECONNECT_GRACE_MS).toBe(60_000);
  });

  it("lets the game go on before the deadline", () => {
    const game = { mode: "online", status: "in_progress", turn: "X", turnDeadline: later(1) };
    expect(clockEnding(game, now)).toBeNull();
  });

  it.each([
    ["X", "O"],
    ["O", "X"],
  ] as const)("when %s runs out of time, %s wins by timeout", (turn, winner) => {
    const game = { mode: "online", status: "in_progress", turn, turnDeadline: ago(1) };
    expect(clockEnding(game, now)).toEqual({ winner, reason: "timeout" });
  });

  it("also applies in games against the computer", () => {
    const game = { mode: "ai", status: "in_progress", turn: "X", turnDeadline: ago(1) };
    expect(clockEnding(game, now)).toEqual({ winner: "O", reason: "timeout" });
  });

  it.each(["waiting", "finished", "aborted"])("ignores a %s game", (status) => {
    expect(clockEnding({ status, turn: "X", turnDeadline: ago(1000) }, now)).toBeNull();
  });
});

describe("disconnect and reconnection grace", () => {
  const late = { mode: "online", status: "in_progress", turn: "X", turnDeadline: ago(1) };

  it("times out a player who is still connected", () => {
    const game = { ...late, lastSeen: { X: ago(2000), O: now } };
    expect(clockEnding(game, now)).toEqual({ winner: "O", reason: "timeout" });
  });

  it("gives a disconnected player the grace period to come back", () => {
    const game = { ...late, lastSeen: { X: ago(OFFLINE_AFTER_MS + 1), O: now } };
    expect(clockEnding(game, now)).toBeNull();
    const edge = { ...late, lastSeen: { X: ago(RECONNECT_GRACE_MS) } };
    expect(clockEnding(edge, now)).toBeNull();
  });

  it("gives the win to the waiting player after the grace period", () => {
    const game = { ...late, lastSeen: { X: ago(RECONNECT_GRACE_MS + 1), O: now } };
    expect(clockEnding(game, now)).toEqual({ winner: "O", reason: "disconnect" });
  });

  it("times out a player who never opened the game", () => {
    expect(clockEnding({ ...late, lastSeen: { O: now } }, now)).toEqual({
      winner: "O",
      reason: "timeout",
    });
  });

  it("does not wait for disconnected players in games against the computer", () => {
    const game = { ...late, mode: "ai", lastSeen: { X: ago(30_000) } };
    expect(clockEnding(game, now)).toEqual({ winner: "O", reason: "timeout" });
  });

  it("does nothing before the deadline, even if the opponent is away", () => {
    const game = { ...late, turnDeadline: later(5000), lastSeen: { O: ago(120_000) } };
    expect(clockEnding(game, now)).toBeNull();
  });
});

describe("helpers", () => {
  it("builds the finishing update", () => {
    expect(clockEndingUpdate({ winner: "O", reason: "timeout" }, now)).toEqual({
      status: "finished",
      result: "O",
      finishedReason: "timeout",
      finishedAt: now,
      turnDeadline: null,
    });
  });

  it("writes lastSeen at most every few seconds", () => {
    expect(shouldTouchLastSeen(null, now)).toBe(true);
    expect(shouldTouchLastSeen(ago(LAST_SEEN_WRITE_EVERY_MS - 1), now)).toBe(false);
    expect(shouldTouchLastSeen(ago(LAST_SEEN_WRITE_EVERY_MS), now)).toBe(true);
  });

  it("counts whole seconds left and never goes below zero", () => {
    expect(secondsLeft(null, now.getTime())).toBeNull();
    expect(secondsLeft(later(29_100).toISOString(), now.getTime())).toBe(30);
    expect(secondsLeft(ago(5000), now.getTime())).toBe(0);
  });
});
