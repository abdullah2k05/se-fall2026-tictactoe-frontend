import type { BoardSize, GameMode, GameRecord, Statistics, SymbolStatistics } from './types';

export interface HistoryFilter {
  mode?: GameMode | 'all';
  boardSize?: BoardSize | 'all';
}

/** Filters game records by optional mode and board size criteria. */
export function filterRecords(records: readonly GameRecord[], filter: HistoryFilter = {}): GameRecord[] {
  return records.filter((record) => {
    if (filter.mode && filter.mode !== 'all' && record.mode !== filter.mode) return false;
    if (filter.boardSize && filter.boardSize !== 'all' && record.boardSize !== filter.boardSize) return false;
    return true;
  });
}

function calculateWinRate(wins: number, played: number): number {
  return played === 0 ? 0 : Math.round((wins / played) * 1000) / 10;
}

function tallyRecords(
  records: readonly GameRecord[],
  isWin: (record: GameRecord) => boolean,
): SymbolStatistics {
  const played = records.length;
  let wins = 0;
  let losses = 0;
  let draws = 0;

  for (const record of records) {
    if (record.winner === null) {
      draws += 1;
    } else if (isWin(record)) {
      wins += 1;
    } else {
      losses += 1;
    }
  }

  return {
    played,
    wins,
    losses,
    draws,
    winRate: calculateWinRate(wins, played),
  };
}

/** Aggregates overall human-perspective statistics and per-symbol breakdowns. */
export function computeStatistics(records: readonly GameRecord[]): Statistics {
  const overall = tallyRecords(records, (record) => record.winner === record.humanSymbol);
  return {
    ...overall,
    bySymbol: {
      X: tallyRecords(records, (record) => record.winner === 'X'),
      O: tallyRecords(records, (record) => record.winner === 'O'),
    },
  };
}

/** Formats a numeric win rate percentage for display (e.g. `50%` or `33.3%`). */
export function formatWinRate(value: number): string {
  return `${Number.isInteger(value) ? value : value.toFixed(1)}%`;
}
