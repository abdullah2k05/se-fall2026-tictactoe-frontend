import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { GameRecord } from '../domain/types';
import { clearCache, readCache, writeCache } from './cache';
import {
  browserOnline,
  fetchHistory,
  flushPending,
  isBackendConfigured,
  submitGame,
} from './apiClient';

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

function response(status: number, body: unknown) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  };
}

function envelope(data: unknown) {
  return { success: true, data };
}

const fetchMock = vi.fn();

beforeEach(() => {
  clearCache();
  localStorage.clear();
  fetchMock.mockReset();
  vi.stubGlobal('fetch', fetchMock);
});

describe('backend configuration', () => {
  it('detects a missing backend', () => {
    expect(isBackendConfigured('')).toBe(false);
    expect(isBackendConfigured('https://api.test')).toBe(true);
  });

  it('reports browser connectivity', () => {
    expect(typeof browserOnline()).toBe('boolean');
  });
});

describe('submitGame', () => {
  it('persists locally when no backend is configured', async () => {
    const result = await submitGame(record(), '');
    expect(result).toMatchObject({ persisted: true, source: 'local' });
    expect(readCache().data.history).toHaveLength(1);
    expect(readCache().data.pending).toHaveLength(0);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('posts a record to game-records with an idempotency key', async () => {
    fetchMock.mockResolvedValue(response(201, envelope(record())));
    const result = await submitGame(record({ pending: true }), 'https://api.test');
    expect(result).toMatchObject({ persisted: true, source: 'server' });
    expect(fetchMock).toHaveBeenCalledWith(
      'https://api.test/game-records',
      expect.objectContaining({
        method: 'POST',
        headers: expect.objectContaining({ 'Idempotency-Key': 'r1' }),
      }),
    );
    const body = JSON.parse(fetchMock.mock.calls[0][1].body as string);
    expect(body).not.toHaveProperty('pending');
    expect(readCache().data.history).toHaveLength(1);
  });

  it('unwraps a successful backend envelope', async () => {
    fetchMock.mockResolvedValue(response(200, envelope(record({ id: 'saved' }))));
    const result = await submitGame(record(), 'https://api.test');
    expect(result.record.id).toBe('saved');
    expect(result.persisted).toBe(true);
  });

  it('uses the submitted record when the server response is malformed', async () => {
    fetchMock.mockResolvedValue(response(201, { unexpected: true }));
    const result = await submitGame(record(), 'https://api.test');
    expect(result.record.id).toBe('r1');
  });

  it('treats a duplicate (409) as persisted', async () => {
    fetchMock.mockResolvedValue(response(409, null));
    const result = await submitGame(record(), 'https://api.test');
    expect(result.persisted).toBe(true);
    expect(readCache().data.history).toHaveLength(1);
  });

  it('queues the record when the backend reports failure', async () => {
    fetchMock.mockResolvedValue(response(400, { success: false, error: { code: 'VALIDATION_ERROR' } }));
    const result = await submitGame(record(), 'https://api.test');
    expect(result).toMatchObject({ persisted: false, source: 'cache' });
    expect(readCache().data.pending).toHaveLength(1);
  });

  it('queues the record when the request fails', async () => {
    fetchMock.mockRejectedValue(new Error('offline'));
    const result = await submitGame(record(), 'https://api.test');
    expect(result).toMatchObject({ persisted: false, source: 'cache' });
    expect(result.record.pending).toBe(true);
    expect(readCache().data.pending).toHaveLength(1);
    expect(readCache().data.history).toHaveLength(0);
  });

  it('queues the record on a server error', async () => {
    fetchMock.mockResolvedValue(response(500, null));
    const result = await submitGame(record(), 'https://api.test');
    expect(result.persisted).toBe(false);
    expect(readCache().data.pending).toHaveLength(1);
  });
});

describe('fetchHistory', () => {
  it('returns local history and pending records without a backend', async () => {
    writeCache({ history: [record()], pending: [record({ id: 'r2', idempotencyKey: 'r2' })] });
    const result = await fetchHistory('');
    expect(result.source).toBe('local');
    expect(result.complete).toBe(true);
    expect(result.records).toHaveLength(2);
    expect(result.records.find((item) => item.id === 'r2')?.pending).toBe(true);
  });

  it('loads server history from the backend envelope, skips malformed records and merges pending', async () => {
    writeCache({ pending: [record({ id: 'pending', idempotencyKey: 'pending' })] });
    fetchMock.mockResolvedValue(response(200, envelope({ records: [record(), { bad: true }] })));
    const result = await fetchHistory('https://api.test');
    expect(fetchMock).toHaveBeenCalledWith(
      'https://api.test/game-records',
      expect.any(Object),
    );
    expect(result.source).toBe('server');
    expect(result.complete).toBe(true);
    expect(result.records.map((item) => item.id).sort()).toEqual(['pending', 'r1']);
    expect(readCache().data.history).toHaveLength(1);
  });

  it('skips varied malformed records', async () => {
    const valid = record();
    const pendingFlag = record({ id: 'pending-flag', idempotencyKey: 'pending-flag', pending: true });
    fetchMock.mockResolvedValue(
      response(200, envelope({ records: [
        { ...valid, id: '' },
        { ...valid, boardSize: 5 },
        { ...valid, mode: 'online' },
        { ...valid, result: 'loss' },
        { ...valid, winner: 'Z' },
        { ...valid, humanSymbol: 'Z' },
        { ...valid, aiSymbol: 'Z' },
        { ...valid, completedAt: 'not-a-date' },
        { ...valid, moves: 'invalid' },
        { ...valid, moves: [{ index: 99, row: 0, col: 0, symbol: 'X' }] },
        { ...valid, id: 'fallback', idempotencyKey: undefined, pending: true },
        pendingFlag,
        valid,
        record({ id: 'r2', idempotencyKey: 'r2' }),
      ] })),
    );
    const result = await fetchHistory('https://api.test');
    expect(result.records.map((item) => item.id).sort()).toEqual(['fallback', 'pending-flag', 'r1', 'r2']);
    expect(result.records.find((item) => item.id === 'fallback')?.idempotencyKey).toBe('fallback');
    expect(result.records.find((item) => item.id === 'pending-flag')?.pending).toBe(true);
  });

  it('accepts a games list inside the envelope', async () => {
    fetchMock.mockResolvedValue(response(200, envelope({ games: [record()] })));
    const result = await fetchHistory('https://api.test');
    expect(result.source).toBe('server');
    expect(result.records).toHaveLength(1);
  });

  it('accepts a bare array payload', async () => {
    fetchMock.mockResolvedValue(response(200, [record()]));
    const result = await fetchHistory('https://api.test');
    expect(result.records).toHaveLength(1);
  });

  it('treats a primitive payload as an empty history', async () => {
    fetchMock.mockResolvedValue(response(200, 'unexpected'));
    const result = await fetchHistory('https://api.test');
    expect(result.source).toBe('server');
    expect(result.records).toEqual([]);
  });

  it('works when AbortSignal.timeout is unavailable', async () => {
    const original = globalThis.AbortSignal;
    vi.stubGlobal('AbortSignal', undefined);
    try {
      fetchMock.mockResolvedValue(response(200, envelope({ records: [record()] })));
      const result = await fetchHistory('https://api.test');
      expect(result.records).toHaveLength(1);
      expect(fetchMock.mock.calls[0][1].signal).toBeUndefined();
    } finally {
      vi.stubGlobal('AbortSignal', original);
    }
  });

  it('falls back to cached history when the backend reports failure', async () => {
    writeCache({ history: [record()] });
    fetchMock.mockResolvedValue(response(400, { success: false, error: { code: 'VALIDATION_ERROR' } }));
    const result = await fetchHistory('https://api.test');
    expect(result).toMatchObject({ source: 'cache', complete: false });
    expect(result.records).toHaveLength(1);
  });

  it('falls back to cached history when the request fails', async () => {
    writeCache({ history: [record()] });
    fetchMock.mockRejectedValue(new Error('offline'));
    const result = await fetchHistory('https://api.test');
    expect(result).toMatchObject({ source: 'cache', complete: false });
    expect(result.records).toHaveLength(1);
  });

  it('falls back when the server responds with an error', async () => {
    fetchMock.mockResolvedValue(response(503, null));
    const result = await fetchHistory('https://api.test');
    expect(result.source).toBe('cache');
  });
});

describe('flushPending', () => {
  it('does nothing without a backend', async () => {
    writeCache({ pending: [record()] });
    await expect(flushPending('')).resolves.toEqual({ synced: 0, remaining: 1 });
  });

  it('submits queued records in order and clears them', async () => {
    writeCache({ pending: [record(), record({ id: 'r2', idempotencyKey: 'r2' })] });
    fetchMock.mockResolvedValue(response(201, envelope(record())));
    const result = await flushPending('https://api.test');
    expect(result).toEqual({ synced: 2, remaining: 0 });
    expect(readCache().data.pending).toHaveLength(0);
    expect(readCache().data.history).toHaveLength(1);
  });

  it('stops at the first failure and keeps the remaining queue', async () => {
    writeCache({ pending: [record(), record({ id: 'r2', idempotencyKey: 'r2' })] });
    fetchMock.mockRejectedValue(new Error('offline'));
    const result = await flushPending('https://api.test');
    expect(result).toEqual({ synced: 0, remaining: 2 });
  });
});
