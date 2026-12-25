import React, { useEffect, useState } from 'react';
import { computeStatistics, filterRecords } from '../../domain/statistics';
import type { GameRecord, HistoryResult, Session } from '../../domain/types';
import { fetchHistory } from '../../services/apiClient';
import styles from './ScoreStrip.module.css';
import { boardSizeLabel, modeLabel } from './labels';

export interface ScoreStripProps {
  session: Session;
  lastCompleted: GameRecord | null;
}

/**
 * Wins and draws from completed games with the same mode and board size as the current game.
 * AI games are counted as You/AI, friend games as X/O.
 *
 * History is read once. Games finished while the strip is on screen are added from
 * `lastCompleted`, because the App submits them asynchronously and does not report back here.
 */
export function ScoreStrip({ session, lastCompleted }: ScoreStripProps): React.ReactElement {
  const [history, setHistory] = useState<HistoryResult | null>(null);
  const [failed, setFailed] = useState(false);
  const [finishedHere, setFinishedHere] = useState<GameRecord[]>([]);

  useEffect(() => {
    let active = true;
    fetchHistory().then(
      (result) => {
        if (active) setHistory(result);
      },
      () => {
        if (active) setFailed(true);
      },
    );
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (lastCompleted) setFinishedHere((records) => [...records, lastCompleted]);
  }, [lastCompleted]);

  const records = new Map([...(history?.records ?? []), ...finishedHere].map((record) => [record.id, record]));
  const stats = computeStatistics(
    filterRecords([...records.values()], { mode: session.mode, boardSize: session.boardSize }),
  );
  const scores =
    session.mode === 'ai'
      ? [
          { label: 'You', value: stats.wins },
          { label: 'Draws', value: stats.draws },
          { label: 'AI', value: stats.losses },
        ]
      : [
          { label: 'X wins', value: stats.bySymbol.X.wins },
          { label: 'Draws', value: stats.draws },
          { label: 'O wins', value: stats.bySymbol.O.wins },
        ];

  let note: string | null = null;
  if (failed) note = 'Past scores are unavailable.';
  else if (!history) note = 'Loading past scores…';
  else if (!history.complete) note = 'Showing saved scores; the server could not be reached.';

  return (
    <section className={styles.strip} aria-label="Score">
      <p className={styles.caption}>
        Score: {modeLabel(session.mode)}, {boardSizeLabel(session.boardSize)}
      </p>
      <dl className={styles.scores}>
        {scores.map(({ label, value }) => (
          <div key={label} className={styles.score}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      {note && <p className={styles.caption}>{note}</p>}
    </section>
  );
}
