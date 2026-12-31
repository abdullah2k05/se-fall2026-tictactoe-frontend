import { Types, isValidObjectId } from "mongoose";
import { ApiError } from "@/lib/api/errors";
import { connectToDatabase } from "@/lib/db/mongodb";
import { Game } from "@/models/Game";
import { User } from "@/models/User";

/**
 * Admin tools for games (REQ-ADMIN-5): see the games that are still open and end a stuck one.
 * Ending a game sets it to "aborted", which gives no win, loss or draw to anybody.
 */

/** An in-progress game with no change for this long is shown as stuck. */
export const STUCK_AFTER_MS = 10 * 60_000;
export const ADMIN_GAMES_LIMIT = 100;

export type AdminGame = {
  id: string;
  code: string | null;
  mode: "online" | "ai";
  status: "waiting" | "in_progress";
  players: { X: string | null; O: string | null };
  moves: number;
  tournamentId: string | null;
  createdAt: string;
  updatedAt: string;
  stuck: boolean;
  idleMinutes: number;
};

type RawGame = {
  _id: { toString(): string };
  code?: string | null;
  mode: string;
  status: string;
  playerX?: { toString(): string } | null;
  playerO?: { toString(): string } | null;
  version?: number | null;
  tournament?: { toString(): string } | null;
  createdAt?: Date | null;
  updatedAt?: Date | null;
};

/** Pure: the admin view of one game. `names` maps user ids to usernames. */
export function toAdminGame(game: RawGame, names: Map<string, string>, now: Date): AdminGame {
  const updated = game.updatedAt ?? game.createdAt ?? now;
  const idleMs = Math.max(0, now.getTime() - updated.getTime());
  const nameOf = (id: { toString(): string } | null | undefined, computer: boolean) => {
    if (id) return names.get(id.toString()) ?? "Unknown player";
    return computer ? "Computer" : null;
  };
  const ai = game.mode === "ai";
  return {
    id: game._id.toString(),
    code: game.code ?? null,
    mode: ai ? "ai" : "online",
    status: game.status === "waiting" ? "waiting" : "in_progress",
    players: { X: nameOf(game.playerX, ai), O: nameOf(game.playerO, ai) },
    moves: game.version ?? 0,
    tournamentId: game.tournament?.toString() ?? null,
    createdAt: (game.createdAt ?? updated).toISOString(),
    updatedAt: updated.toISOString(),
    stuck: game.status === "in_progress" && idleMs >= STUCK_AFTER_MS,
    idleMinutes: Math.floor(idleMs / 60_000),
  };
}

/** Pure: stuck games first, then the rest; the longest idle first inside each group. */
export function sortAdminGames(games: AdminGame[]): AdminGame[] {
  return [...games].sort((a, b) => {
    if (a.stuck !== b.stuck) return a.stuck ? -1 : 1;
    return Date.parse(a.updatedAt) - Date.parse(b.updatedAt);
  });
}

/** GET /admin/games */
export async function listActiveGames(now: Date = new Date()): Promise<AdminGame[]> {
  await connectToDatabase();
  const games = await Game.find({ status: { $in: ["waiting", "in_progress"] } })
    .sort({ updatedAt: 1 })
    .limit(ADMIN_GAMES_LIMIT)
    .select("code mode status playerX playerO version tournament createdAt updatedAt")
    .lean<RawGame[]>();

  const ids = new Set<string>();
  for (const g of games) {
    if (g.playerX) ids.add(g.playerX.toString());
    if (g.playerO) ids.add(g.playerO.toString());
  }
  const users = await User.find({ _id: { $in: [...ids].map((id) => new Types.ObjectId(id)) } })
    .select("username")
    .lean<{ _id: { toString(): string }; username: string }[]>();
  const names = new Map(users.map((u) => [u._id.toString(), u.username]));

  return sortAdminGames(games.map((g) => toAdminGame(g, names, now)));
}

/** POST /admin/games/{id}/end: aborts a waiting or running game. No stats change. */
export async function endGameAsAdmin(id: string, now: Date = new Date()): Promise<AdminGame> {
  if (!isValidObjectId(id)) throw new ApiError("NOT_FOUND", "Game not found.");
  await connectToDatabase();

  const ended = await Game.findOneAndUpdate(
    { _id: new Types.ObjectId(id), status: { $in: ["waiting", "in_progress"] } },
    { $set: { status: "aborted", finishedAt: now, turnDeadline: null } },
    { new: true },
  ).lean<RawGame>();

  if (!ended) {
    const exists = await Game.exists({ _id: new Types.ObjectId(id) });
    throw exists
      ? new ApiError("CONFLICT", "This game has already ended.")
      : new ApiError("NOT_FOUND", "Game not found.");
  }
  // The returned view keeps the game's last open status so the admin list can drop it.
  return toAdminGame({ ...ended, status: "in_progress" }, new Map(), now);
}
