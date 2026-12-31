/**
 * Player levels. Pure rules, no database code.
 * A player starts at level 1 (REQ-LEVEL-1) and gains one level for every 20 wins (REQ-LEVEL-2).
 * Only wins count, so a loss can never lower the level (REQ-LEVEL-6).
 */
export const WINS_PER_LEVEL = 20;
export const START_LEVEL = 1;

function cleanWins(wins: number): number {
  return Number.isFinite(wins) && wins > 0 ? Math.floor(wins) : 0;
}

export function levelFromWins(wins: number): number {
  return START_LEVEL + Math.floor(cleanWins(wins) / WINS_PER_LEVEL);
}

/** Progress to the next level (REQ-LEVEL-3). */
export function levelProgress(wins: number): { level: number; winsToNextLevel: number } {
  const w = cleanWins(wins);
  return { level: levelFromWins(w), winsToNextLevel: WINS_PER_LEVEL - (w % WINS_PER_LEVEL) };
}

/** True when this win takes the player to a new level (REQ-LEVEL-4). */
export function reachedNewLevel(winsBefore: number, winsAfter: number): boolean {
  return levelFromWins(winsAfter) > levelFromWins(winsBefore);
}
