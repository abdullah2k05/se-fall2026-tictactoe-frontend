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
const SYNC_RETRY_MS = 2000;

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

  const sync = useCallback(async () => {
    if (!activeRef.current) return;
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
      if (activeRef.current) setSyncing(false);
    }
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

  useEffect(() => {
    if (!ready || !activeRef.current || count === 0) return;
    const timer = window.setInterval(() => {
      void sync();
    }, SYNC_RETRY_MS);
    return () => window.clearInterval(timer);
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
