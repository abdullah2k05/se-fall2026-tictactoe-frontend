import { Types } from "mongoose";
import { z } from "zod";
import { connectToDatabase } from "@/lib/db/mongodb";
import type { Mark } from "@/lib/game/engine";
import { Game } from "@/models/Game";
import { User } from "@/models/User";
import { outcomeFor, type Outcome } from "./record";

/** Games per page of the history (REQ-STATS-1). */
export const HISTORY_PAGE_SIZE = 20;

export const historyQuerySchema = z.object({
  page: z.coerce.number().int().min(1).max(10_000).default(1),
});

export type HistoryEntry = {
  id: string;
  opponent: string;
  mode: "online" | "ai";
  /** The result from my side. */
  result: Outcome;
  /** ISO time the game ended. */
  date: string;
};

export type HistoryPage = {
  games: HistoryEntry[];
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
};

/** The parts of a stored finished game that the history reads. */
export type HistoryGame = {
  _id: { toString(): string };
  mode: string;
  result?: string | null;
  playerX?: { toString(): string } | null;
  playerO?: { toString(): string } | null;
  aiDifficulty?: string | null;
  finishedAt?: Date | null;
  updatedAt?: Date | null;
};

/** One history row seen by `userId`, or null when the user did not play in the game. */
export function toHistoryEntry(
  game: HistoryGame,
  userId: string,
  names: ReadonlyMap<string, string>,
): HistoryEntry | null {
  const x = game.playerX?.toString() ?? null;
  const o = game.playerO?.toString() ?? null;
  const mark: Mark | null = x === userId ? "X" : o === userId ? "O" : null;
  if (mark === null) return null;
  if (game.result !== "X" && game.result !== "O" && game.result !== "draw") return null;

  const mode = game.mode === "ai" ? "ai" : "online";
  const opponentId = mark === "X" ? o : x;
  const opponent =
    mode === "ai"
      ? `Computer${game.aiDifficulty ? ` (${game.aiDifficulty})` : ""}`
      : ((opponentId && names.get(opponentId)) ?? "Unknown player");

  return {
    id: game._id.toString(),
    opponent,
    mode,
    result: outcomeFor(game.result, mark),
    date: (game.finishedAt ?? game.updatedAt ?? new Date(0)).toISOString(),
  };
}

/** The finished games of a user, newest first, 20 per page (REQ-STATS-1, REQ-STATS-3). */
export async function listGameHistory(userId: string, page = 1): Promise<HistoryPage> {
  await connectToDatabase();
  const id = new Types.ObjectId(userId);
  const filter = { status: "finished" as const, $or: [{ playerX: id }, { playerO: id }] };

  const [total, games] = await Promise.all([
    Game.countDocuments(filter),
    Game.find(filter)
      .sort({ updatedAt: -1, _id: -1 })
      .skip((page - 1) * HISTORY_PAGE_SIZE)
      .limit(HISTORY_PAGE_SIZE)
      .select("mode result playerX playerO aiDifficulty finishedAt updatedAt")
      .lean<HistoryGame[]>(),
  ]);

  const opponentIds = new Set<string>();
  for (const game of games) {
    for (const player of [game.playerX, game.playerO]) {
      const pid = player?.toString();
      if (pid && pid !== userId) opponentIds.add(pid);
    }
  }
  const users = opponentIds.size
    ? await User.find({ _id: { $in: [...opponentIds].map((p) => new Types.ObjectId(p)) } })
        .select("username displayName")
        .lean<{ _id: { toString(): string }; username: string; displayName?: string | null }[]>()
    : [];
  const names = new Map(users.map((u) => [u._id.toString(), u.displayName?.trim() || u.username]));

  return {
    games: games
      .map((game) => toHistoryEntry(game, userId, names))
      .filter((entry): entry is HistoryEntry => entry !== null),
    page,
    pageSize: HISTORY_PAGE_SIZE,
    total,
    totalPages: Math.max(1, Math.ceil(total / HISTORY_PAGE_SIZE)),
  };
}
