import { describe, expect, it } from "vitest";
import { clockEnding, nextTurnDeadline, SHOW_UP_MS } from "@/lib/games/clock";
import { getFinishedReasonLabel } from "@/lib/games/presentation";

/** Walkover in tournament games (REQ-TOUR-7). */
const now = new Date("2026-12-06T12:00:00Z");
const ago = (ms: number) => new Date(now.getTime() - ms);
const inFuture = (ms: number) => new Date(now.getTime() + ms);

describe("clockEnding with a show-up window", () => {
  it("waits until the deadline, which covers the whole window", () => {
    const game = {
      mode: "online",
      status: "in_progress",
      turn: "X",
      turnDeadline: inFuture(60_000),
      showUpBy: inFuture(60_000),
      lastSeen: {},
    };
    expect(clockEnding(game, now)).toBeNull();
  });

  it("gives the win by walkover when the player to move never opened the game", () => {
    const game = {
      mode: "online",
      status: "in_progress",
      turn: "X",
      turnDeadline: ago(1000),
      showUpBy: ago(1000),
      lastSeen: { O: ago(2000) },
    };
    expect(clockEnding(game, now)).toEqual({ winner: "O", reason: "walkover" });
  });

  it("is a normal timeout when the player to move did show up", () => {
    const game = {
      mode: "online",
      status: "in_progress",
      turn: "O",
      turnDeadline: ago(1000),
      showUpBy: ago(60_000),
      lastSeen: { X: ago(2000), O: ago(3000) },
    };
    expect(clockEnding(game, now)).toEqual({ winner: "X", reason: "timeout" });
  });

  it("never gives a walkover outside tournaments", () => {
    const game = { mode: "online", status: "in_progress", turn: "X", turnDeadline: ago(1000) };
    expect(clockEnding(game, now)).toEqual({ winner: "O", reason: "timeout" });
  });
});

describe("nextTurnDeadline", () => {
  const normal = inFuture(30_000);

  it("keeps the rest of the window for a player who has not shown up yet", () => {
    const showUpBy = inFuture(SHOW_UP_MS);
    expect(nextTurnDeadline(normal, { showUpBy, lastSeen: { X: now } }, "O")).toEqual(showUpBy);
  });

  it("uses the normal turn time once the player has been seen", () => {
    const showUpBy = inFuture(SHOW_UP_MS);
    expect(nextTurnDeadline(normal, { showUpBy, lastSeen: { O: now } }, "O")).toEqual(normal);
  });

  it("uses the normal turn time after the window and outside tournaments", () => {
    expect(nextTurnDeadline(normal, { showUpBy: ago(1000), lastSeen: {} }, "O")).toEqual(normal);
    expect(nextTurnDeadline(normal, {}, "O")).toEqual(normal);
  });
});

describe("walkover label", () => {
  it("explains the result", () => {
    expect(getFinishedReasonLabel("walkover")).toMatch(/did not show up/);
  });
});
