import { describe, expect, it } from "vitest";
import { STUCK_AFTER_MS, sortAdminGames, toAdminGame } from "@/lib/games/admin";

const now = new Date("2026-12-01T10:00:00Z");
const ago = (ms: number) => new Date(now.getTime() - ms);
const names = new Map([
  ["u1", "alice"],
  ["u2", "bob"],
]);

function raw(id: string, status: string, idleMs: number, extra: Record<string, unknown> = {}) {
  return {
    _id: id,
    mode: "online",
    status,
    playerX: "u1",
    playerO: "u2",
    version: 3,
    createdAt: ago(idleMs + 1000),
    updatedAt: ago(idleMs),
    ...extra,
  };
}

describe("toAdminGame", () => {
  it("shows player names, moves and idle time", () => {
    const game = toAdminGame(raw("g1", "in_progress", 5 * 60_000), names, now);
    expect(game).toMatchObject({
      id: "g1",
      players: { X: "alice", O: "bob" },
      moves: 3,
      stuck: false,
      idleMinutes: 5,
    });
  });

  it("marks an in-progress game as stuck after 10 minutes without a change", () => {
    expect(toAdminGame(raw("g", "in_progress", STUCK_AFTER_MS), names, now).stuck).toBe(true);
    expect(toAdminGame(raw("g", "in_progress", STUCK_AFTER_MS - 1), names, now).stuck).toBe(false);
  });

  it("never marks a waiting game as stuck", () => {
    const game = toAdminGame(
      raw("g", "waiting", 3 * STUCK_AFTER_MS, { playerO: null }),
      names,
      now,
    );
    expect(game).toMatchObject({ stuck: false, players: { X: "alice", O: null } });
  });

  it("names the computer's seat in games against the computer", () => {
    const game = toAdminGame(raw("g", "in_progress", 0, { mode: "ai", playerO: null }), names, now);
    expect(game.players).toEqual({ X: "alice", O: "Computer" });
    expect(game.mode).toBe("ai");
  });
});

describe("sortAdminGames", () => {
  it("puts stuck games first, then the longest idle", () => {
    const games = [
      toAdminGame(raw("fresh", "in_progress", 60_000), names, now),
      toAdminGame(raw("stuck-new", "in_progress", STUCK_AFTER_MS + 1), names, now),
      toAdminGame(raw("waiting-old", "waiting", 5 * 60_000), names, now),
      toAdminGame(raw("stuck-old", "in_progress", 3 * STUCK_AFTER_MS), names, now),
    ];
    expect(sortAdminGames(games).map((g) => g.id)).toEqual([
      "stuck-old",
      "stuck-new",
      "waiting-old",
      "fresh",
    ]);
  });
});
