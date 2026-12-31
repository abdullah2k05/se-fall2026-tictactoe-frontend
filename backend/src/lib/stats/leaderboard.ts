import { z } from "zod";
import { connectToDatabase } from "@/lib/db/mongodb";
import { levelFromWins } from "@/lib/game/level";
import { AppSetting } from "@/models/AppSetting";
import { User } from "@/models/User";
import { winRate } from "./rate";

export const DEFAULT_LEADERBOARD_LIMIT = 20;
export const MAX_LEADERBOARD_LIMIT = 100;

export const leaderboardQuerySchema = z.object({
  limit: z.coerce
    .number()
    .int()
    .min(1)
    .max(MAX_LEADERBOARD_LIMIT)
    .default(DEFAULT_LEADERBOARD_LIMIT),
});

export type LeaderboardPlayer = {
  id: string;
  name: string;
  wins: number;
  losses: number;
  draws: number;
  /** Lifetime wins, for the level, when the ranking only counts results since a reset. */
  totalWins?: number;
};

export type LeaderboardRow = LeaderboardPlayer & {
  rank: number;
  level: number;
  /** Wins divided by games played, 0..1. */
  winRate: number;
};

export type Leaderboard = {
  players: LeaderboardRow[];
  /** My own row, even when I am not in the top list; null for guests and visitors. */
  me: LeaderboardRow | null;
  /** When an administrator last reset the leaderboard (REQ-ADMIN-6); null if never. */
  resetAt?: string | null;
};

/** AppSetting key holding the time of the last leaderboard reset. */
export const LEADERBOARD_RESET_KEY = "leaderboardResetAt";

/**
 * Orders two players: more wins first, then the higher win rate, then fewer losses (D3).
 * Returns 0 when they are level on all three, so they share a rank.
 */
export function compareStanding(a: LeaderboardPlayer, b: LeaderboardPlayer): number {
  if (a.wins !== b.wins) return b.wins - a.wins;
  const rateA = winRate(a);
  const rateB = winRate(b);
  if (rateA !== rateB) return rateB - rateA;
  return a.losses - b.losses;
}

/**
 * Ranks players (REQ-STATS-4, REQ-STATS-6, REQ-STATS-7). Players level on every rule share a rank
 * and the next rank is skipped ("1, 2, 2, 4"); among them the name decides the display order.
 */
export function rankPlayers(players: readonly LeaderboardPlayer[]): LeaderboardRow[] {
  const sorted = [...players].sort(
    (a, b) => compareStanding(a, b) || a.name.localeCompare(b.name) || a.id.localeCompare(b.id),
  );
  const rows: LeaderboardRow[] = [];
  sorted.forEach((player, index) => {
    const previous = rows[index - 1];
    const rank = previous && compareStanding(previous, player) === 0 ? previous.rank : index + 1;
    const level = levelFromWins(player.totalWins ?? player.wins);
    rows.push({ ...player, rank, level, winRate: winRate(player) });
  });
  return rows;
}

/** The top of the ranking plus my own row. */
export function buildLeaderboard(
  players: readonly LeaderboardPlayer[],
  limit: number,
  meId: string | null,
): Leaderboard {
  const ranked = rankPlayers(players);
  return {
    players: ranked.slice(0, limit),
    me: (meId && ranked.find((row) => row.id === meId)) || null,
  };
}

/** Registered players only: no guests and no banned accounts (REQ-STATS-6). */
export async function getLeaderboard(limit: number, meId: string | null): Promise<Leaderboard> {
  await connectToDatabase();
  type Counts = Partial<{ wins: number; losses: number; draws: number }> | null;
  const [users, reset] = await Promise.all([
    User.find({ isGuest: { $ne: true }, status: { $ne: "banned" } })
      .select("username displayName stats season")
      .lean<
        {
          _id: { toString(): string };
          username: string;
          displayName?: string | null;
          stats?: Counts;
          season?: Counts;
        }[]
      >(),
    AppSetting.findOne({ key: LEADERBOARD_RESET_KEY }).lean<{ date?: Date | null }>(),
  ]);

  // Until the first reset the ranking uses the lifetime totals, which every account has.
  const resetAt = reset?.date ?? null;
  const players = users.map((user) => {
    const counts = resetAt ? user.season : user.stats;
    return {
      id: user._id.toString(),
      name: user.displayName?.trim() || user.username,
      wins: counts?.wins ?? 0,
      losses: counts?.losses ?? 0,
      draws: counts?.draws ?? 0,
      totalWins: user.stats?.wins ?? 0,
    };
  });
  return {
    ...buildLeaderboard(players, limit, meId),
    resetAt: resetAt ? new Date(resetAt).toISOString() : null,
  };
}

/**
 * Starts a new leaderboard season (REQ-ADMIN-6): every player's ranking results go back to zero.
 * Lifetime statistics and levels are kept, so a reset never lowers a level (REQ-LEVEL-6).
 */
export async function resetLeaderboard(now = new Date()): Promise<{ resetAt: string }> {
  await connectToDatabase();
  await User.updateMany({}, { $set: { season: { wins: 0, losses: 0, draws: 0 } } });
  await AppSetting.updateOne(
    { key: LEADERBOARD_RESET_KEY },
    { $set: { date: now } },
    { upsert: true },
  );
  return { resetAt: now.toISOString() };
}
