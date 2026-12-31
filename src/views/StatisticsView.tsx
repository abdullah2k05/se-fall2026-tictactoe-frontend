import React, { useState } from 'react';
import { computeStatistics, filterRecords, formatWinRate } from '../domain/statistics';
import type { BoardSize, GameMode } from '../domain/types';
import { useHistory } from '../hooks/useHistory';

export interface StatisticsViewProps {
  onBack: () => void;
  /** Changes when saved history may have changed in the background (the App passes the pending count). */
  refreshKey?: number;
}

/** Summarizes the validated history returned by the API client. */
export function StatisticsView({ onBack, refreshKey }: StatisticsViewProps): React.ReactElement {
  const { result, records, loading, error, refresh } = useHistory('Unable to load statistics.', refreshKey);
  const [mode, setMode] = useState<GameMode | 'all'>('all');
  const [boardSize, setBoardSize] = useState<BoardSize | 'all'>('all');
  const visibleRecords = filterRecords(records, { mode, boardSize });
  const stats = computeStatistics(visibleRecords);
  const isIncomplete = result !== null && (!result.complete || result.source !== 'server');

  return (
    <section className="card" aria-labelledby="statistics-heading">
      <h2 id="statistics-heading" className="card-title">Game Statistics</h2>
      <div className="action-row">
        <button type="button" className="btn" onClick={onBack}>Back to Setup</button>
        <button type="button" className="btn" onClick={refresh} disabled={loading}>
          {loading ? 'Loading…' : 'Refresh statistics'}
        </button>
      </div>

      {loading && <p role="status" className="muted">Loading statistics…</p>}

      {!loading && error !== null && (
        <div role="alert">
          <p>Unable to load statistics: {error}</p>
          <button type="button" className="btn" onClick={refresh}>Retry</button>
        </div>
      )}

      {!loading && error === null && result !== null && (
        <>
          {isIncomplete && (
            <p role="status">Statistics are based on cached data and may be incomplete.</p>
          )}
          {result.source === 'cache' && <p role="status">Showing locally cached history.</p>}
          {result.source === 'local' && <p role="status">Showing locally stored history.</p>}

          <div className="option-row" aria-label="Statistics filters">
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

          {visibleRecords.length === 0 && (
            <p role="status" className="muted">
              {records.length === 0
                ? 'No completed games yet.'
                : 'No games match the selected filters.'}
            </p>
          )}

          <section aria-labelledby="overall-statistics-heading">
            <h3 id="overall-statistics-heading">Overall</h3>
            <dl>
              <div><dt>Games played</dt><dd>{stats.played}</dd></div>
              <div><dt>Wins</dt><dd>{stats.wins}</dd></div>
              <div><dt>Losses</dt><dd>{stats.losses}</dd></div>
              <div><dt>Draws</dt><dd>{stats.draws}</dd></div>
              <div><dt>Win rate</dt><dd>{formatWinRate(stats.winRate)}</dd></div>
            </dl>
          </section>

          <section aria-labelledby="symbol-statistics-heading">
            <h3 id="symbol-statistics-heading">Per-symbol breakdown</h3>
            {(['X', 'O'] as const).map((symbol) => {
              const symbolStats = stats.bySymbol[symbol];
              return (
                <section key={symbol} aria-labelledby={`symbol-${symbol}-heading`}>
                  <h4 id={`symbol-${symbol}-heading`}>{symbol}</h4>
                  <dl>
                    <div><dt>Games as {symbol}</dt><dd>{symbolStats.played}</dd></div>
                    <div><dt>{symbol} wins</dt><dd>{symbolStats.wins}</dd></div>
                    <div><dt>{symbol} losses</dt><dd>{symbolStats.losses}</dd></div>
                    <div><dt>{symbol} draws</dt><dd>{symbolStats.draws}</dd></div>
                    <div><dt>{symbol} win rate</dt><dd>{formatWinRate(symbolStats.winRate)}</dd></div>
                  </dl>
                </section>
              );
            })}
          </section>
        </>
      )}
    </section>
  );
}
