import { Types } from "mongoose";
import { levelFromWins } from "@/lib/game/level";
import { User } from "@/models/User";
import type { PlayerInfo } from "./types";

/**
 * Names and levels of the players shown with every game state (SCRUM-128). Every poll and every
 * move used to look both players up in the database; they hardly ever change during a game, so
 * they are kept for a few seconds per server instance and fetched with one query when needed.
 */
export const PLAYER_CACHE_MS = 15_000;
const MAX_ENTRIES = 2000;

type Entry = { info: PlayerInfo; at: number };

export class PlayerCache {
  private readonly entries = new Map<string, Entry>();

  constructor(
    private readonly ttlMs = PLAYER_CACHE_MS,
    private readonly now: () => number = Date.now,
  ) {}

  get(id: string): PlayerInfo | null {
    const entry = this.entries.get(id);
    if (!entry) return null;
    if (this.now() - entry.at > this.ttlMs) {
      this.entries.delete(id);
      return null;
    }
    return entry.info;
  }

  set(info: PlayerInfo & { id: string }): void {
    if (this.entries.size >= MAX_ENTRIES) {
      const oldest = this.entries.keys().next().value;
      if (oldest !== undefined) this.entries.delete(oldest);
    }
    this.entries.set(info.id, { info, at: this.now() });
  }

  /** Forget a player, e.g. after a finished game changed their level. */
  delete(id: string): void {
    this.entries.delete(id);
  }
}

const cache = new PlayerCache();

/** Forget cached players (their level may have changed after a game). */
export function forgetPlayers(ids: (string | null | undefined)[]): void {
  for (const id of ids) if (id) cache.delete(id);
}

/** Player details for the given user ids, with at most one database query. */
export async function playerInfos(
  ids: (string | null)[],
  source: PlayerCache = cache,
): Promise<(PlayerInfo | null)[]> {
  const missing = [...new Set(ids.filter((id): id is string => id !== null && !source.get(id)))];
  if (missing.length > 0) {
    const users = await User.find({
      _id: {
        $in: missing.filter((id) => Types.ObjectId.isValid(id)).map((id) => new Types.ObjectId(id)),
      },
    })
      .select("username stats.wins")
      .lean<{ _id: Types.ObjectId; username: string; stats?: { wins?: number } | null }[]>();
    const found = new Map(users.map((u) => [u._id.toString(), u]));
    for (const id of missing) {
      const user = found.get(id);
      source.set({
        id,
        name: user?.username ?? "Player",
        level: levelFromWins(user?.stats?.wins ?? 0),
        isComputer: false,
      });
    }
  }
  return ids.map((id) => (id === null ? null : source.get(id)));
}
