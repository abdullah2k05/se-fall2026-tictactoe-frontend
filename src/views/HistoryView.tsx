import React, { useState } from 'react';
import { filterRecords } from '../domain/statistics';
import type { BoardSize, GameMode } from '../domain/types';
import { useHistory } from '../hooks/useHistory';

export interface HistoryViewProps {
  onBack: () => void;
  /** Changes when saved history may have changed in the background (the App passes the pending count). */
  refreshKey?: number;
}

function readableDate(value: string): string {
  return new Date(value).toLocaleString();
}

/** Displays completed games, including records that are still queued for sync. */
export function HistoryView({ onBack, refreshKey }: HistoryViewProps): React.ReactElement {
  const { result, records, loading, error, refresh } = useHistory('Unable to load game history.', refreshKey);
  const [mode, setMode] = useState<GameMode | 'all'>('all');
  const [boardSize, setBoardSize] = useState<BoardSize | 'all'>('all');
  const sortedRecords = [...records].sort(
    (first, second) => Date.parse(second.completedAt) - Date.parse(first.completedAt),
  );
  const visibleRecords = filterRecords(sortedRecords, { mode, boardSize });

  return (
    <section className="card" aria-labelledby="history-heading">
      <h2 id="history-heading" className="card-title">Game History</h2>
      <div className="action-row">
        <button type="button" className="btn" onClick={onBack}>Back to Setup</button>
        <button type="button" className="btn" onClick={refresh} disabled={loading}>
          {loading ? 'Loading…' : 'Refresh history'}
        </button>
      </div>

      {loading && <p role="status" className="muted">Loading history…</p>}

      {!loading && error !== null && (
        <div role="alert">
          <p>Unable to load game history: {error}</p>
          <button type="button" className="btn" onClick={refresh}>Retry</button>
        </div>
      )}

      {!loading && error === null && result !== null && (
        <>
          {(!result.complete || result.source === 'cache') && (
            <p role="status">Showing locally cached history.</p>
          )}
          {result.source === 'local' && <p role="status">Showing locally stored history.</p>}

          <div className="option-row" aria-label="History filters">
            <label>
              Mode
              <select
                aria-label="Filter by mode"
                value={mode}
                onChange={(event) => {
                  const value = event.target.value;
                  setMode(value === 'friend' || value === 'ai' ? value : 'all');
                }}
              >
                <option value="all">All modes</option>
                <option value="friend">Play with a friend</option>
                <option value="ai">Play with AI</option>
              </select>
            </label>
            <label>
              Board size
              <select
                aria-label="Filter by board size"
                value={boardSize}
                onChange={(event) => {
                  const value = event.target.value;
                  setBoardSize(value === '3' ? 3 : value === '4' ? 4 : 'all');
                }}
              >
                <option value="all">All sizes</option>
                <option value="3">3×3</option>
                <option value="4">4×4</option>
              </select>
            </label>
          </div>

          {records.some((record) => record.pending === true) && (
            <p role="status">Some games are queued and will sync when the backend is available.</p>
          )}

          {visibleRecords.length === 0 ? (
            <p role="status" className="muted">
              {records.length === 0
                ? 'No completed games yet.'
                : 'No games match the selected filters.'}
            </p>
          ) : (
            <ul aria-label="Completed games">
              {visibleRecords.map((record) => (
                <li key={record.id}>
                  <h3>{record.boardSize}×{record.boardSize} · {record.mode === 'ai' ? 'Play with AI' : 'Play with a friend'}</h3>
                  <p>
                    {record.winner === null ? 'Draw' : `Winner: ${record.winner}`}
                    {' · '}Your symbol: {record.humanSymbol}
                  </p>
                  <p>
                    Completed:{' '}
                    <time dateTime={record.completedAt}>{readableDate(record.completedAt)}</time>
                  </p>
                  {record.pending === true && <p><strong>Pending sync</strong></p>}
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </section>
  );
}
