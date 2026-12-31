import { useCallback, useEffect, useRef, useState, type Dispatch } from 'react';
import { browserOnline, fetchHistory, flushPending, submitGame } from '../services/apiClient';
import { readCache, writeCache } from '../services/cache';
import type { GameAction, GameState } from '../state/gameReducer';

export interface PersistenceStatus {
  ready: boolean;
  online: boolean;
  syncing: boolean;
  cacheReset: boolean;
  pendingCount: number;
  lastError: string | null;
}

const SYNC_ERROR = 'Could not sync game data.';
// Retry delay while records are still pending: starts at 2 s and doubles up to 30 s,
// so a backend that stays down is not called every few seconds forever.
const SYNC_RETRY_MS = 2000;
const SYNC_RETRY_MAX_MS = 30000;

function queuedCount(): number {
  return readCache().data.pending.length;
}

export function useGamePersistence(
  state: GameState,
  dispatch: Dispatch<GameAction>,
  options?: { baseUrl?: string },
): PersistenceStatus {
  const baseUrl = options?.baseUrl;
  const [ready, setReady] = useState(false);
  const [online, setOnline] = useState(() => browserOnline());
  const [syncing, setSyncing] = useState(false);
  const [cacheReset, setCacheReset] = useState(false);
  const [count, setCount] = useState(0);
  const [lastError, setLastError] = useState<string | null>(null);

  const activeRef = useRef(true);
  const startupRef = useRef(false);
  const submittedRef = useRef(new Set<string>());
  // The sync that is running right now, if any. A second call joins it instead of
  // starting another flush, so slow requests (5 s timeout) can never pile up.
  const inFlightRef = useRef<Promise<void> | null>(null);

  const sync = useCallback((): Promise<void> => {
    if (!activeRef.current) return Promise.resolve();
    if (inFlightRef.current) return inFlightRef.current;

    const run = async () => {
      setSyncing(true);
      try {
        const result = await flushPending(baseUrl);
        if (!activeRef.current) return;
        setCount(result.remaining);
        setLastError(result.remaining > 0 ? SYNC_ERROR : null);
        await fetchHistory(baseUrl);
        if (!activeRef.current) return;
        setCount(queuedCount());
      } catch {
        if (activeRef.current) setLastError(SYNC_ERROR);
      } finally {
        inFlightRef.current = null;
        if (activeRef.current) setSyncing(false);
      }
    };

    inFlightRef.current = run();
    return inFlightRef.current;
  }, [baseUrl]);

  useEffect(() => {
    activeRef.current = true;
    return () => {
      activeRef.current = false;
    };
  }, []);

  useEffect(() => {
    if (startupRef.current) return;
    startupRef.current = true;

    const cache = readCache();
    if (cache.reset) setCacheReset(true);
    if (cache.data.session) dispatch({ type: 'restore', session: cache.data.session });
    setCount(cache.data.pending.length);
    setReady(true);
    void sync();
  }, [dispatch, sync]);

  useEffect(() => {
    if (!ready || !activeRef.current) return;
    writeCache({ session: state.session });
  }, [ready, state.session]);

  useEffect(() => {
    const completed = state.lastCompleted;
    if (!completed || submittedRef.current.has(completed.id)) return;
    submittedRef.current.add(completed.id);

    const submit = async () => {
      if (!activeRef.current) return;
      setSyncing(true);
      try {
        const result = await submitGame(completed, baseUrl);
        if (!activeRef.current) return;
        setCount(queuedCount());
        setLastError(result.persisted ? null : SYNC_ERROR);
      } catch {
        if (activeRef.current) setLastError(SYNC_ERROR);
      } finally {
        if (activeRef.current) setSyncing(false);
      }
    };
    void submit();
  }, [baseUrl, state.lastCompleted]);

  // The browser only fires `online` when the network comes back. When the network
  // was fine but the backend was down, nothing fires, so pending records are retried
  // on a timer. The delay doubles after each try and resets when the count changes.
  useEffect(() => {
    if (!ready || !activeRef.current || count === 0) return;
    let stopped = false;
    let delay = SYNC_RETRY_MS;
    let timer: number | undefined;

    const attempt = async () => {
      if (browserOnline()) await sync();
      if (stopped) return;
      delay = Math.min(delay * 2, SYNC_RETRY_MAX_MS);
      timer = window.setTimeout(() => void attempt(), delay);
    };

    timer = window.setTimeout(() => void attempt(), delay);
    return () => {
      stopped = true;
      window.clearTimeout(timer);
    };
  }, [ready, count, sync]);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.addEventListener !== 'function') return;
    const handleOnline = () => {
      if (!activeRef.current) return;
      setOnline(browserOnline());
      void sync();
    };
    const handleOffline = () => {
      if (!activeRef.current) return;
      setOnline(browserOnline());
    };
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [sync]);

  return { ready, online, syncing, cacheReset, pendingCount: count, lastError };
}
