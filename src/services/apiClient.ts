import type { GameRecord, HistoryResult } from '../domain/types';
import {
  mergeRecords,
  parseRecord,
  readCache,
  removeRecord,
  upsertRecord,
  writeCache,
} from './cache';

const ENV_BASE = (import.meta.env.VITE_API_URL as string | undefined) ?? '';
export const DEFAULT_API_BASE = ENV_BASE.replace(/\/+$/, '');

export interface SubmitResult {
  record: GameRecord;
  persisted: boolean;
  source: 'server' | 'cache' | 'local';
}

export interface FlushResult {
  synced: number;
  remaining: number;
}

function requestTimeout(): AbortSignal | undefined {
  return typeof AbortSignal !== 'undefined' && 'timeout' in AbortSignal
    ? AbortSignal.timeout(5000)
    : undefined;
}

function unwrapEnvelope(payload: unknown): unknown {
  if (payload && typeof payload === 'object' && !Array.isArray(payload)) {
    const body = payload as Record<string, unknown>;
    if (body.success === false) throw new Error('Backend request failed');
    if (body.success === true) return body.data;
  }
  return payload;
}

function recordListFromPayload(payload: unknown): GameRecord[] {
  const data = unwrapEnvelope(payload);
  const rawList = Array.isArray(data)
    ? data
    : data && typeof data === 'object'
      ? ((data as Record<string, unknown>).records ?? (data as Record<string, unknown>).games)
      : null;
  if (!Array.isArray(rawList)) return [];
  return rawList.map(parseRecord).filter((record): record is GameRecord => record !== null);
}

function recordBody(record: GameRecord): GameRecord {
  return {
    id: record.id,
    idempotencyKey: record.idempotencyKey,
    boardSize: record.boardSize,
    mode: record.mode,
    result: record.result,
    winner: record.winner,
    humanSymbol: record.humanSymbol,
    aiSymbol: record.aiSymbol,
    completedAt: record.completedAt,
    moves: record.moves,
  };
}

function localHistory(): GameRecord[] {
  const { data } = readCache();
  return mergeRecords(data.history, data.pending.map((record) => ({ ...record, pending: true })));
}

export function isBackendConfigured(baseUrl: string = DEFAULT_API_BASE): boolean {
  return baseUrl.length > 0;
}

export async function fetchHistory(baseUrl: string = DEFAULT_API_BASE): Promise<HistoryResult> {
  const cache = readCache().data;
  if (!isBackendConfigured(baseUrl)) {
    return { records: localHistory(), source: 'local', complete: true };
  }

  try {
    const response = await fetch(`${baseUrl}/game-records`, {
      headers: { Accept: 'application/json' },
      signal: requestTimeout(),
    });
    if (!response.ok) throw new Error(`History request failed with ${response.status}`);
    const records = recordListFromPayload(await response.json());
    writeCache({ history: records });
    return {
      records: mergeRecords(records, cache.pending.map((record) => ({ ...record, pending: true }))),
      source: 'server',
      complete: true,
    };
  } catch {
    return {
      records: mergeRecords(cache.history, cache.pending.map((record) => ({ ...record, pending: true }))),
      source: 'cache',
      complete: false,
    };
  }
}

export async function submitGame(
  record: GameRecord,
  baseUrl: string = DEFAULT_API_BASE,
): Promise<SubmitResult> {
  const cache = readCache().data;
  const stored: GameRecord = { ...record, pending: false };

  if (!isBackendConfigured(baseUrl)) {
    writeCache({
      history: upsertRecord(cache.history, stored),
      pending: removeRecord(cache.pending, record.id),
    });
    return { record: stored, persisted: true, source: 'local' };
  }

  try {
    const response = await fetch(`${baseUrl}/game-records`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        'Idempotency-Key': record.idempotencyKey,
      },
      body: JSON.stringify(recordBody(record)),
      signal: requestTimeout(),
    });
    if (response.status === 409) {
      writeCache({
        history: upsertRecord(cache.history, stored),
        pending: removeRecord(cache.pending, record.id),
      });
      return { record: stored, persisted: true, source: 'server' };
    }
    if (response.status !== 200 && response.status !== 201) {
      throw new Error(`Submit failed with ${response.status}`);
    }
    const payload = await response.json().catch(() => null);
    const saved = parseRecord(unwrapEnvelope(payload)) ?? stored;
    const normalized = { ...saved, pending: false };
    writeCache({
      history: upsertRecord(cache.history, normalized),
      pending: removeRecord(cache.pending, record.id),
    });
    return { record: normalized, persisted: true, source: 'server' };
  } catch {
    const pendingRecord = { ...record, pending: true };
    writeCache({ pending: upsertRecord(cache.pending, pendingRecord) });
    return { record: pendingRecord, persisted: false, source: 'cache' };
  }
}

export async function flushPending(baseUrl: string = DEFAULT_API_BASE): Promise<FlushResult> {
  if (!isBackendConfigured(baseUrl)) return { synced: 0, remaining: readCache().data.pending.length };
  const pending = [...readCache().data.pending];
  let synced = 0;
  for (const record of pending) {
    const result = await submitGame(record, baseUrl);
    if (!result.persisted) break;
    synced += 1;
  }
  return { synced, remaining: readCache().data.pending.length };
}

export function browserOnline(): boolean {
  return typeof navigator === 'undefined' ? true : navigator.onLine;
}
