import { describe, expect, it } from 'vitest';
import type { GameRecord } from '../domain/types';
import { computeStatistics, filterRecords, formatWinRate } from './statistics';

function record(overrides: Partial<GameRecord> = {}): GameRecord {
  return {
    id: 'r1',
    idempotencyKey: 'r1',
    boardSize: 3,
    mode: 'friend',
    result: 'win',
    winner: 'X',
    humanSymbol: 'X',
    aiSymbol: null,
    completedAt: '2026-11-04T10:00:00.000Z',
    moves: [],
    ...overrides,
  };
}

describe('computeStatistics', () => {
  it('returns zeroed statistics for no games', () => {
    expect(computeStatistics([])).toEqual({
      played: 0,
      wins: 0,
      losses: 0,
      draws: 0,
      winRate: 0,
      bySymbol: {
        X: { played: 0, wins: 0, losses: 0, draws: 0, winRate: 0 },
        O: { played: 0, wins: 0, losses: 0, draws: 0, winRate: 0 },
      },
    });
  });

  it('counts wins, losses and draws from the human perspective', () => {
    const stats = computeStatistics([
      record(),
      record({ id: 'r2', winner: 'O', result: 'win', humanSymbol: 'X' }),
      record({ id: 'r3', winner: null, result: 'draw' }),
    ]);
    expect(stats).toMatchObject({ played: 3, wins: 1, losses: 1, draws: 1, winRate: 33.3 });
  });

  it('reports per-symbol counters', () => {
    const stats = computeStatistics([record(), record({ id: 'r2', winner: 'O' })]);
    expect(stats.bySymbol.X).toMatchObject({ played: 2, wins: 1, losses: 1, winRate: 50 });
    expect(stats.bySymbol.O).toMatchObject({ played: 2, wins: 1, losses: 1, winRate: 50 });
  });

  it('uses the human symbol from each record', () => {
    const stats = computeStatistics([record({ humanSymbol: 'O', winner: 'O' })]);
    expect(stats.wins).toBe(1);
    expect(stats.losses).toBe(0);
  });

  it('formats the win rate', () => {
    expect(formatWinRate(0)).toBe('0%');
    expect(formatWinRate(33.3)).toBe('33.3%');
    expect(formatWinRate(50)).toBe('50%');
  });
});

describe('filterRecords', () => {
  const records = [
    record({ id: 'a', mode: 'friend', boardSize: 3 }),
    record({ id: 'b', mode: 'ai', boardSize: 3 }),
    record({ id: 'c', mode: 'friend', boardSize: 4 }),
  ];

  it('returns all records with no filter', () => {
    expect(filterRecords(records)).toHaveLength(3);
  });

  it('filters by mode', () => {
    expect(filterRecords(records, { mode: 'friend' }).map((item) => item.id)).toEqual(['a', 'c']);
    expect(filterRecords(records, { mode: 'all' })).toHaveLength(3);
  });

  it('filters by board size', () => {
    expect(filterRecords(records, { boardSize: 4 }).map((item) => item.id)).toEqual(['c']);
    expect(filterRecords(records, { boardSize: 'all' })).toHaveLength(3);
  });

  it('combines filters', () => {
    expect(filterRecords(records, { mode: 'friend', boardSize: 3 }).map((item) => item.id)).toEqual(['a']);
  });
});
