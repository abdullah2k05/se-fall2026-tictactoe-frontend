/** Pure win-rate helpers, safe to use in the browser (REQ-STATS-1, REQ-STATS-4). */
export type Record3 = { wins: number; losses: number; draws: number };

/** Wins divided by games played, 0 when no games were played. */
export function winRate({ wins, losses, draws }: Record3): number {
  const played = wins + losses + draws;
  return played > 0 ? wins / played : 0;
}

/** Win rate as a whole percentage, e.g. 67. */
export function winRatePercent(stats: Record3): number {
  return Math.round(winRate(stats) * 100);
}
