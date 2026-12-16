import { describe, expect, it } from "vitest";
import {
  buildLeaderboard,
  leaderboardQuerySchema,
  rankPlayers,
  type LeaderboardPlayer,
} from "@/lib/stats/leaderboard";
import { winRate, winRatePercent } from "@/lib/stats/rate";

const p = (id: string, wins: number, losses: number, draws = 0): LeaderboardPlayer => ({
  id,
  name: id,
  wins,
  losses,
  draws,
});

describe("winRate", () => {
  it("is wins over games played, 0 with no games", () => {
    expect(winRate({ wins: 2, losses: 1, draws: 1 })).toBe(0.5);
    expect(winRate({ wins: 0, losses: 0, draws: 0 })).toBe(0);
    expect(winRatePercent({ wins: 2, losses: 1, draws: 0 })).toBe(67);
  });
});

describe("rankPlayers (REQ-STATS-4, D3)", () => {
  it("ranks by wins first", () => {
    expect(rankPlayers([p("a", 1, 0), p("b", 5, 9), p("c", 3, 0)]).map((r) => r.id)).toEqual([
      "b",
      "c",
      "a",
    ]);
  });

  it("breaks a tie on wins by win rate, then by fewest losses", () => {
    // b: 4/5 = 0.8, a: 4/8 = 0.5. c and d have the same rate (4/6); d has fewer losses.
    const ranked = rankPlayers([p("a", 4, 4), p("b", 4, 1), p("c", 4, 2, 0), p("d", 4, 0, 2)]);
    expect(ranked.map((r) => r.id)).toEqual(["b", "d", "c", "a"]);
  });

  it("gives players level on every rule the same rank and skips the next", () => {
    const ranked = rankPlayers([p("a", 5, 1), p("b", 3, 0), p("c", 3, 0), p("d", 1, 0)]);
    expect(ranked.map((r) => r.rank)).toEqual([1, 2, 2, 4]);
  });

  it("adds the level and win rate", () => {
    expect(rankPlayers([p("a", 20, 5)])[0]).toMatchObject({ level: 2, winRate: 0.8, rank: 1 });
  });
});

describe("buildLeaderboard (REQ-STATS-7)", () => {
  const players = Array.from({ length: 30 }, (_, i) => p(`u${i}`, 30 - i, 0));

  it("returns the top players only", () => {
    const board = buildLeaderboard(players, 20, null);
    expect(board.players).toHaveLength(20);
    expect(board.players[0]).toMatchObject({ id: "u0", rank: 1 });
    expect(board.me).toBeNull();
  });

  it("includes my row even when I am not in the top list", () => {
    expect(buildLeaderboard(players, 20, "u25").me).toMatchObject({ id: "u25", rank: 26 });
  });

  it("returns no row for someone who is not ranked", () => {
    expect(buildLeaderboard(players, 20, "guest").me).toBeNull();
  });
});

describe("leaderboardQuerySchema", () => {
  it("defaults to 20 and caps the limit", () => {
    expect(leaderboardQuerySchema.parse({}).limit).toBe(20);
    expect(leaderboardQuerySchema.parse({ limit: "5" }).limit).toBe(5);
    expect(leaderboardQuerySchema.safeParse({ limit: "0" }).success).toBe(false);
    expect(leaderboardQuerySchema.safeParse({ limit: "1000" }).success).toBe(false);
  });
});
