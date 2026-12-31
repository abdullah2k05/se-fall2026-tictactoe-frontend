import { useEffect, useRef, useState } from 'react';
import type { GameRecord, HistoryResult } from '../domain/types';
import { fetchHistory } from '../services/apiClient';

export interface HistoryState {
  result: HistoryResult | null;
  /** Only the records that are safe to render. */
  records: GameRecord[];
  loading: boolean;
  error: string | null;
  /** Loads again and shows the loading state (Refresh / Retry buttons). */
  refresh: () => void;
}

/** Extra guard on top of the API client's validation, so a bad record can never crash a view. */
export function isRenderableRecord(record: GameRecord): boolean {
  return (
    typeof record === 'object' &&
    record !== null &&
    typeof record.id === 'string' &&
    record.id.length > 0 &&
    (record.boardSize === 3 || record.boardSize === 4) &&
    (record.mode === 'friend' || record.mode === 'ai') &&
    (record.result === 'win' || record.result === 'draw') &&
    (record.winner === null || record.winner === 'X' || record.winner === 'O') &&
    (record.humanSymbol === 'X' || record.humanSymbol === 'O') &&
    typeof record.completedAt === 'string' &&
    Number.isFinite(Date.parse(record.completedAt))
  );
}

/**
 * Loads the game history for the History and Statistics screens.
 *
 * `refreshKey` should change whenever the saved history may have changed in the
 * background (the App passes the pending count). When it changes the history is
 * loaded again quietly: the current list stays on screen until the new one arrives,
 * so a background sync does not flash a loading message.
 */
export function useHistory(errorMessage: string, refreshKey = 0): HistoryState {
  const [result, setResult] = useState<HistoryResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [requestNumber, setRequestNumber] = useState(0);
  const lastKeyRef = useRef(refreshKey);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    void fetchHistory()
      .then((history) => {
        if (active) setResult(history);
      })
      .catch((reason: unknown) => {
        if (active) setError(reason instanceof Error ? reason.message : errorMessage);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [requestNumber, errorMessage]);

  useEffect(() => {
    // Compare with the last key instead of skipping the first run, so React
    // StrictMode's double effect does not trigger an extra request.
    if (lastKeyRef.current === refreshKey) return;
    lastKeyRef.current = refreshKey;
    let active = true;
    void fetchHistory()
      .then((history) => {
        if (!active) return;
        setResult(history);
        setError(null);
      })
      .catch(() => {
        // A failed quiet refresh keeps the data already on screen.
      });
    return () => {
      active = false;
    };
  }, [refreshKey]);

  const records = result && Array.isArray(result.records) ? result.records.filter(isRenderableRecord) : [];

  return {
    result,
    records,
    loading,
    error,
    refresh: () => setRequestNumber((current) => current + 1),
  };
}
