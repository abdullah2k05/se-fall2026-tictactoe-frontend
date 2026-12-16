import { connectToDatabase } from "@/lib/db/mongodb";
import { Game } from "@/models/Game";
import { Tournament } from "@/models/Tournament";
import { User } from "@/models/User";

/** Basic usage statistics for administrators (REQ-ADMIN-7). */
export const USAGE_DAYS = 7;
const DAY_MS = 24 * 60 * 60 * 1000;

export type UsageStats = {
  users: { registered: number; guests: number; admins: number; suspended: number; banned: number };
  /** Players who played (or are playing) a game in the last 24 hours. */
  activePlayers24h: number;
  games: {
    total: number;
    waiting: number;
    inProgress: number;
    finished: number;
    aborted: number;
    vsComputer: number;
    online: number;
  };
  /** Games started per day, oldest first, for the last `USAGE_DAYS` days (UTC dates). */
  gamesPerDay: { date: string; count: number }[];
  tournaments: { open: number; running: number; finished: number };
  generatedAt: string;
};

/** Pure: UTC day keys "YYYY-MM-DD" for the last `days` days, oldest first. */
export function lastDays(now: Date, days = USAGE_DAYS): string[] {
  const today = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  return Array.from({ length: days }, (_, i) =>
    new Date(today - (days - 1 - i) * DAY_MS).toISOString().slice(0, 10),
  );
}

/** Pure: fills in zero for days without games. */
export function fillDays(
  counts: { _id: string; count: number }[],
  now: Date,
  days = USAGE_DAYS,
): { date: string; count: number }[] {
  const byDay = new Map(counts.map((c) => [c._id, c.count]));
  return lastDays(now, days).map((date) => ({ date, count: byDay.get(date) ?? 0 }));
}

type Counted = { _id: string | null; count: number };

function countBy(rows: Counted[]): Map<string, number> {
  return new Map(rows.map((r) => [String(r._id), r.count]));
}

export async function getUsageStats(now: Date = new Date()): Promise<UsageStats> {
  await connectToDatabase();
  const since24h = new Date(now.getTime() - DAY_MS);
  const firstDay = new Date(`${lastDays(now)[0]}T00:00:00.000Z`);

  const [userGroups, gameStatus, gameModes, perDay, active, tournaments] = await Promise.all([
    User.aggregate<{ _id: { guest: boolean; role: string; status: string }; count: number }>([
      {
        $group: {
          _id: {
            guest: { $ifNull: ["$isGuest", false] },
            role: { $ifNull: ["$role", "player"] },
            status: { $ifNull: ["$status", "active"] },
          },
          count: { $sum: 1 },
        },
      },
    ]),
    Game.aggregate<Counted>([{ $group: { _id: "$status", count: { $sum: 1 } } }]),
    Game.aggregate<Counted>([{ $group: { _id: "$mode", count: { $sum: 1 } } }]),
    Game.aggregate<{ _id: string; count: number }>([
      { $match: { createdAt: { $gte: firstDay } } },
      {
        $group: {
          _id: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt", timezone: "UTC" } },
          count: { $sum: 1 },
        },
      },
    ]),
    Game.aggregate<{ players: number }>([
      { $match: { updatedAt: { $gte: since24h } } },
      { $project: { p: ["$playerX", "$playerO"] } },
      { $unwind: "$p" },
      { $match: { p: { $ne: null } } },
      { $group: { _id: "$p" } },
      { $count: "players" },
    ]),
    Tournament.aggregate<Counted>([{ $group: { _id: "$status", count: { $sum: 1 } } }]),
  ]);

  const users = { registered: 0, guests: 0, admins: 0, suspended: 0, banned: 0 };
  for (const { _id, count } of userGroups) {
    if (_id.guest) users.guests += count;
    else users.registered += count;
    if (_id.role === "admin") users.admins += count;
    if (_id.status === "suspended") users.suspended += count;
    if (_id.status === "banned") users.banned += count;
  }

  const status = countBy(gameStatus);
  const modes = countBy(gameModes);
  const tours = countBy(tournaments);
  return {
    users,
    activePlayers24h: active[0]?.players ?? 0,
    games: {
      total: [...status.values()].reduce((a, b) => a + b, 0),
      waiting: status.get("waiting") ?? 0,
      inProgress: status.get("in_progress") ?? 0,
      finished: status.get("finished") ?? 0,
      aborted: status.get("aborted") ?? 0,
      vsComputer: modes.get("ai") ?? 0,
      online: modes.get("online") ?? 0,
    },
    gamesPerDay: fillDays(perDay, now),
    tournaments: {
      open: tours.get("open") ?? 0,
      running: tours.get("running") ?? 0,
      finished: tours.get("finished") ?? 0,
    },
    generatedAt: now.toISOString(),
  };
}
