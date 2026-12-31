import { otherMark, type Mark } from "@/lib/game/engine";

/**
 * Turn time limit and disconnect rules (REQ-GAME-12, REQ-GAME-14, D3). Checked lazily: whenever a
 * game is read or played, `clockEnding` says whether it must end now. Pure, so it is unit tested.
 */

/** A player whose game screen has not polled for this long counts as disconnected. */
export const OFFLINE_AFTER_MS = 10_000;
/** A disconnected player gets this long, from when they were last seen, to come back. */
export const RECONNECT_GRACE_MS = 60_000;
/** `lastSeen` is only written when it is older than this, so polling does not write every second. */
export const LAST_SEEN_WRITE_EVERY_MS = 5_000;
/** Tournament players get this long after their match is created to open it (REQ-TOUR-7). */
export const SHOW_UP_MS = 3 * 60_000;

export type ClockGame = {
  mode?: string | null;
  status?: string | null;
  turn?: string | null;
  turnDeadline?: Date | null;
  lastSeen?: { X?: Date | null; O?: Date | null } | null;
  /** Tournament games: the end of the show-up window (REQ-TOUR-7). */
  showUpBy?: Date | null;
};

export type ClockEnding = { winner: Mark; reason: "timeout" | "disconnect" | "walkover" };

/**
 * Whether the game must end at `now`. Nothing happens before the turn deadline. After it:
 * - if the player to move is still connected (their screen polled in the last `OFFLINE_AFTER_MS`),
 *   they ran out of time and the other player wins ("timeout", REQ-GAME-12);
 * - if they have disconnected in an online game, they get `RECONNECT_GRACE_MS` from when they were
 *   last seen to come back; after that the other player wins ("disconnect", REQ-GAME-14).
 * A player who was never seen (screen never opened) simply times out.
 */
export function clockEnding(game: ClockGame, now: Date): ClockEnding | null {
  if (game.status !== "in_progress" || !game.turnDeadline) return null;
  if (now.getTime() <= new Date(game.turnDeadline).getTime()) return null;

  const toMove: Mark = game.turn === "O" ? "O" : "X";
  const winner = otherMark(toMove);
  const seen = game.mode === "online" ? game.lastSeen?.[toMove] : null;
  // A tournament player who never opened the game loses by walkover (REQ-TOUR-7).
  if (game.showUpBy && !seen) return { winner, reason: "walkover" };
  if (seen) {
    const away = now.getTime() - new Date(seen).getTime();
    if (away > RECONNECT_GRACE_MS) return { winner, reason: "disconnect" };
    if (away > OFFLINE_AFTER_MS) return null; // disconnected, still within the grace period
  }
  return { winner, reason: "timeout" };
}

/** The fields saved when the clock ends a game. */
export function clockEndingUpdate(ending: ClockEnding, now: Date) {
  return {
    status: "finished" as const,
    result: ending.winner,
    finishedReason: ending.reason,
    finishedAt: now,
    turnDeadline: null,
  };
}

/**
 * The deadline for the next turn. In a tournament game a player who has not opened the game yet
 * keeps the rest of the show-up window instead of only one turn (REQ-TOUR-7).
 */
export function nextTurnDeadline(
  normal: Date,
  game: Pick<ClockGame, "showUpBy" | "lastSeen">,
  nextToMove: Mark,
): Date {
  if (!game.showUpBy || game.lastSeen?.[nextToMove]) return normal;
  const showUpBy = new Date(game.showUpBy);
  return showUpBy.getTime() > normal.getTime() ? showUpBy : normal;
}

/** Whether the viewer's `lastSeen` is stale enough to be written again. */
export function shouldTouchLastSeen(seen: Date | null | undefined, now: Date): boolean {
  return !seen || now.getTime() - new Date(seen).getTime() >= LAST_SEEN_WRITE_EVERY_MS;
}

/** Whole seconds left before `deadline`, never below zero; null without a deadline. */
export function secondsLeft(
  deadline: string | Date | null | undefined,
  now: number,
): number | null {
  if (!deadline) return null;
  return Math.max(0, Math.ceil((new Date(deadline).getTime() - now) / 1000));
}
