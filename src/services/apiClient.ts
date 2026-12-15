import type { GameRecord, HistoryResult } from '../domain/types';
import {
  type CacheData,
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

function recordListFromPayload(payload: unknown): GameRecord[] {
  const rawList = Array.isArray(payload)
    ? payload
    : payload && typeof payload === 'object'
      ? ((payload as Record<string, unknown>).games ?? (payload as Record<string, unknown>).records)
      : null;
  if (!Array.isArray(rawList)) return [];
  return rawList.map(parseRecord).filter((record): record is GameRecord => record !== null);
}

function markPending(records: readonly GameRecord[]): GameRecord[] {
  return records.map((record) => ({ ...record, pending: true }));
}

function mergeWithPending(base: GameRecord[], cache: CacheData): GameRecord[] {
  return mergeRecords(base, markPending(cache.pending));
}

function markPersisted(cache: CacheData, record: GameRecord, originalId: string): void {
  writeCache({
    history: upsertRecord(cache.history, record),
    pending: removeRecord(cache.pending, originalId),
  });
}

/** Returns true when a non-empty backend base URL is configured. */
export function isBackendConfigured(baseUrl: string = DEFAULT_API_BASE): boolean {
  return baseUrl.length > 0;
}

/** Fetches game history from the configured backend, falling back to cached/local records offline. */
export async function fetchHistory(baseUrl: string = DEFAULT_API_BASE): Promise<HistoryResult> {
  const cache = readCache().data;
  if (!isBackendConfigured(baseUrl)) {
    return { records: mergeWithPending(cache.history, cache), source: 'local', complete: true };
  }

  try {
    const response = await fetch(`${baseUrl}/games`, {
      headers: { Accept: 'application/json' },
      signal: requestTimeout(),
    });
    if (!response.ok) throw new Error(`History request failed with ${response.status}`);
    const records = recordListFromPayload(await response.json());
    writeCache({ history: records });
    return {
      records: mergeWithPending(records, cache),
      source: 'server',
      complete: true,
    };
  } catch {
    return {
      records: mergeWithPending(cache.history, cache),
      source: 'cache',
      complete: false,
    };
  }
}

/** Submits a completed game record to the backend, queueing it locally if offline or on error. */
export async function submitGame(
  record: GameRecord,
  baseUrl: string = DEFAULT_API_BASE,
): Promise<SubmitResult> {
  const cache = readCache().data;
  const stored: GameRecord = { ...record, pending: false };

  if (!isBackendConfigured(baseUrl)) {
    markPersisted(cache, stored, record.id);
    return { record: stored, persisted: true, source: 'local' };
  }

  try {
    const response = await fetch(`${baseUrl}/games`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        'Idempotency-Key': record.idempotencyKey,
      },
      body: JSON.stringify(record),
      signal: requestTimeout(),
    });
    if (response.status === 409) {
      markPersisted(cache, stored, record.id);
      return { record: stored, persisted: true, source: 'server' };
    }
    if (response.status !== 200 && response.status !== 201) {
      throw new Error(`Submit failed with ${response.status}`);
    }
    const parsed = await response.json().catch(() => null);
    const saved = parseRecord(parsed) ?? stored;
    const normalized = { ...saved, pending: false };
    markPersisted(cache, normalized, record.id);
    return { record: normalized, persisted: true, source: 'server' };
  } catch {
    const pendingRecord = { ...record, pending: true };
    writeCache({ pending: upsertRecord(cache.pending, pendingRecord) });
    return { record: pendingRecord, persisted: false, source: 'cache' };
  }
}

/** Flushes queued offline game records in order until empty or a request fails. */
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

/** Reports whether the browser currently considers itself online. */
export function browserOnline(): boolean {
  return typeof navigator === 'undefined' ? true : navigator.onLine;
}
