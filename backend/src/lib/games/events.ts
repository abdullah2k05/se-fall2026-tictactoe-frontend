import { isFinishedGame, type GameState } from "./types";
import { recordGameResult } from "@/lib/stats/record";
import { forgetPlayers } from "./players";

/**
 * Called by every code path that ends a game (a winning move, a draw, a resignation, a time-out).
 * It hands the result to the stats code once per game, so the callers do not need to know about
 * stats or levels (REQ-DEV-2), and advances tournament brackets when the game belongs to one
 * (REQ-TOUR-5, 8, 9).
 *
 * Games that are not finished are ignored. Finished game ids are remembered in memory to stop a
 * second call for the same game in the same server instance. Saving a result twice across
 * instances must also be prevented by the stats code, for example with a unique game id.
 */
const MAX_REMEMBERED = 1000;
const handled = new Set<string>();

export async function onGameFinished(game: GameState): Promise<void> {
  if (!isFinishedGame(game) || handled.has(game.id)) return;

  handled.add(game.id);
  if (handled.size > MAX_REMEMBERED) {
    const oldest = handled.values().next().value;
    if (oldest !== undefined) handled.delete(oldest);
  }

  try {
    await recordGameResult(game);
    forgetPlayers([game.playerX, game.playerO]); // their level may have changed
    if (game.tournamentId) {
      // Dynamic import avoids a module cycle: the tournament service creates games through
      // games/service, which imports this file. advanceWinner runs inside that service.
      const { recordTournamentResult } = await import("@/lib/tournaments/service");
      await recordTournamentResult(game);
    }
  } catch (error) {
    handled.delete(game.id); // let a later call try again
    throw error;
  }
}

/** For tests only. */
export function resetFinishedGames(): void {
  handled.clear();
}
