import { beforeEach, describe, expect, it } from 'vitest';
import type { GameRecord, Session } from '../domain/types';
import {
  CACHE_KEY,
  clearCache,
  emptyCache,
  mergeRecords,
  parseRecord,
  parseSession,
  readCache,
  removeRecord,
  upsertRecord,
  writeCache,
} from './cache';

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
    moves: [{ index: 0, row: 0, col: 0, symbol: 'X' }],
    ...overrides,
  };
}

function session(): Session {
  return {
    id: 's1',
    mode: 'friend',
    boardSize: 3,
    humanSymbol: 'X',
    aiSymbol: null,
    board: [null, null, null, null, null, null, null, null, null],
    activeSymbol: 'X',
    status: 'ACTIVE',
    moves: [],
    winningLine: null,
    winner: null,
    version: 0,
    startedAt: '2026-11-04T10:00:00.000Z',
    completedAt: null,
    resultRecorded: false,
  };
}

beforeEach(() => {
  clearCache();
  localStorage.clear();
});

describe('cache persistence', () => {
  it('returns an empty cache when nothing is stored', () => {
    expect(readCache()).toEqual({ data: emptyCache(), reset: false });
  });

  it('round-trips a session, history and pending records', () => {
    const data = {
      session: session(),
      history: [record()],
      pending: [record({ id: 'r2', idempotencyKey: 'r2', pending: true })],
    };
    expect(writeCache(data)).toBe(true);
    const read = readCache();
    expect(read.reset).toBe(false);
    expect(read.data.session?.id).toBe('s1');
    expect(read.data.history).toHaveLength(1);
    expect(read.data.pending).toHaveLength(1);
  });

  it('discards corrupt JSON and reports a reset', () => {
    localStorage.setItem(CACHE_KEY, '{not json');
    expect(readCache()).toEqual({ data: emptyCache(), reset: true });
    expect(localStorage.getItem(CACHE_KEY)).toBeNull();
  });

  it('discards an unsupported cache version', () => {
    localStorage.setItem(CACHE_KEY, JSON.stringify({ version: 99 }));
    expect(readCache().reset).toBe(true);
  });

  it('skips malformed records but keeps valid ones', () => {
    localStorage.setItem(
      CACHE_KEY,
      JSON.stringify({
        version: 1,
        session: null,
        history: [record(), { id: 'bad' }, record({ id: 'r3', idempotencyKey: 'r3' })],
        pending: [],
      }),
    );
    const read = readCache();
    expect(read.reset).toBe(false);
    expect(read.data.history.map((item) => item.id)).toEqual(['r1', 'r3']);
  });

  it('discards a malformed session and reports a reset', () => {
    localStorage.setItem(
      CACHE_KEY,
      JSON.stringify({ version: 1, session: { ...session(), board: [] }, history: [], pending: [] }),
    );
    const read = readCache();
    expect(read.reset).toBe(true);
    expect(read.data.session).toBeNull();
  });

  it('updates only the provided cache sections', () => {
    writeCache({ history: [record()] });
    writeCache({ pending: [record({ id: 'r2', idempotencyKey: 'r2' })] });
    const read = readCache();
    expect(read.data.history).toHaveLength(1);
    expect(read.data.pending).toHaveLength(1);
    expect(read.data.session).toBeNull();
  });

  it('tolerates unknown fields and defaults the idempotency key', () => {
    const parsed = parseRecord({ ...record(), extra: 'ignored', idempotencyKey: undefined });
    expect(parsed?.idempotencyKey).toBe('r1');
  });

  it('rejects malformed records', () => {
    expect(parseRecord(null)).toBeNull();
    expect(parseRecord(record({ boardSize: 5 as 3 }))).toBeNull();
    expect(parseRecord(record({ result: 'loss' as 'win' }))).toBeNull();
    expect(parseRecord(record({ completedAt: 'not-a-date' }))).toBeNull();
    expect(parseRecord(record({ moves: [{ index: 99 }] as never }))).toBeNull();
  });

  it('rejects malformed sessions', () => {
    expect(parseSession(null)).toBeNull();
    expect(parseSession({ ...session(), status: 'BROKEN' })).toBeNull();
    expect(parseSession({ ...session(), activeSymbol: 'Z' })).toBeNull();
    expect(parseSession({ ...session(), version: 1.5 })).toBeNull();
  });
});

describe('record collection helpers', () => {
  it('upserts by id', () => {
    const updated = upsertRecord([record()], record({ result: 'draw', winner: null }));
    expect(updated).toHaveLength(1);
    expect(updated[0].result).toBe('draw');
  });

  it('removes by id', () => {
    expect(removeRecord([record()], 'r1')).toEqual([]);
  });

  it('merges without duplicating ids', () => {
    expect(mergeRecords([record()], [record(), record({ id: 'r2' })])).toHaveLength(2);
  });
});
