import type { BoardSize, GameMode, GameRecord, Statistics, Symbol } from './types';

export interface HistoryFilter {
  mode?: GameMode | 'all';
  boardSize?: BoardSize | 'all';
}

export function filterRecords(records: readonly GameRecord[], filter: HistoryFilter = {}): GameRecord[] {
  return records.filter((record) => {
    if (filter.mode && filter.mode !== 'all' && record.mode !== filter.mode) return false;
    if (filter.boardSize && filter.boardSize !== 'all' && record.boardSize !== filter.boardSize) return false;
    return true;
  });
}

function summarize(records: readonly GameRecord[], symbol: Symbol) {
  const played = records.length;
  let wins = 0;
  let losses = 0;
  let draws = 0;
  for (const record of records) {
    if (record.winner === null) draws += 1;
    else if (record.winner === symbol) wins += 1;
    else losses += 1;
  }
  return {
    played,
    wins,
    losses,
    draws,
    winRate: played === 0 ? 0 : Math.round((wins / played) * 1000) / 10,
  };
}

export function computeStatistics(records: readonly GameRecord[]): Statistics {
  return {
    played: records.length,
    wins: records.filter((record) => record.winner !== null && record.winner === record.humanSymbol).length,
    losses: records.filter((record) => record.winner !== null && record.winner !== record.humanSymbol).length,
    draws: records.filter((record) => record.winner === null).length,
    winRate:
      records.length === 0
        ? 0
        : Math.round(
            (records.filter((record) => record.winner !== null && record.winner === record.humanSymbol).length /
              records.length) *
              1000,
          ) / 10,
    bySymbol: {
      X: summarize(records, 'X'),
      O: summarize(records, 'O'),
    },
  };
}

export function formatWinRate(value: number): string {
  return `${Number.isInteger(value) ? value : value.toFixed(1)}%`;
}
