import { Types } from "mongoose";
import { connectToDatabase } from "@/lib/db/mongodb";
import type { Mark } from "@/lib/game/engine";
import { reachedNewLevel } from "@/lib/game/level";
import type { FinishedGame, GameResult, GameState } from "@/lib/games/types";
import { Game } from "@/models/Game";
import { User } from "@/models/User";

export type Outcome = "win" | "loss" | "draw";
export type PlayerOutcome = { userId: string; mark: Mark; outcome: Outcome };

/** The User.stats field that each outcome increases (REQ-STATS-5). */
export const STAT_FIELD = { win: "wins", loss: "losses", draw: "draws" } as const satisfies Record<
  Outcome,
  string
>;

/** The result of a game seen from one seat. */
export function outcomeFor(result: GameResult, mark: Mark): Outcome {
  if (result === "draw") return "draw";
  return result === mark ? "win" : "loss";
}

type RecordableGame = Pick<GameState, "status" | "result" | "playerX" | "playerO" | "players">;

/**
 * Who gets what from a game: one entry per human seat. Online, AI and tournament games all count;
 * unfinished and aborted games, and the computer's seat, give nothing. Guests are filtered out by
 * `recordGameResult`, which knows the accounts.
 */
export function playerOutcomes(game: RecordableGame): PlayerOutcome[] {
  if (game.status !== "finished" || game.result === null) return [];
  const result = game.result;

  const seats: [Mark, string | null][] = [
    ["X", game.playerX],
    ["O", game.playerO],
  ];
  const outcomes: PlayerOutcome[] = [];
  for (const [mark, userId] of seats) {
    if (!userId || game.players[mark]?.isComputer) continue;
    outcomes.push({ userId, mark, outcome: outcomeFor(result, mark) });
  }
  return outcomes;
}

/**
 * Saves the result of a finished game: player wins, losses and draws (REQ-STATS-1, 2, 5), and so
 * the level that follows from them (REQ-LEVEL-2). The game is marked first with an atomic update,
 * so calling this twice for the same game, even from two servers, counts it only once (NFR-11).
 * Guests are not counted. Returns the ids of players who reached a new level (REQ-LEVEL-4).
 */
export async function recordGameResult(game: FinishedGame): Promise<string[]> {
  const outcomes = playerOutcomes(game);
  if (!Types.ObjectId.isValid(game.id)) return [];

  await connectToDatabase();
  const marked = await Game.updateOne(
    { _id: new Types.ObjectId(game.id), statsRecorded: { $ne: true } },
    { $set: { statsRecorded: true } },
  );
  if (marked.modifiedCount === 0) return [];

  const leveledUp: string[] = [];
  for (const { userId, outcome } of outcomes) {
    if (!Types.ObjectId.isValid(userId)) continue;
    const before = await User.findOneAndUpdate(
      { _id: new Types.ObjectId(userId), isGuest: { $ne: true } },
      // `season` feeds the leaderboard and is cleared by a reset; `stats` keeps the lifetime totals.
      {
        $inc: { [`stats.${STAT_FIELD[outcome]}`]: 1, [`season.${STAT_FIELD[outcome]}`]: 1 },
      },
      { returnDocument: "before" },
    )
      .select("stats.wins")
      .lean<{ stats?: { wins?: number } | null }>();
    if (!before || outcome !== "win") continue;

    const winsBefore = before.stats?.wins ?? 0;
    if (reachedNewLevel(winsBefore, winsBefore + 1)) leveledUp.push(userId);
  }
  return leveledUp;
}
