import React from 'react';
import { toPosition } from '../../domain/rules';
import type { Session, Symbol } from '../../domain/types';
import styles from './GameStatus.module.css';
import { boardSizeLabel, isFinished, modeLabel, playerName } from './labels';

export interface GameStatusProps {
  session: Session;
  aiThinking: boolean;
}

const SYMBOLS: readonly Symbol[] = ['X', 'O'];

const STATUS_LABELS: Record<Session['status'], string> = {
  SETUP: 'Not started',
  ACTIVE: 'In progress',
  WON: 'Finished – win',
  DRAW: 'Finished – draw',
  CANCELLED: 'Cancelled',
};

function headline(session: Session, aiThinking: boolean): string {
  if (session.status === 'DRAW') return "It's a draw!";
  if (session.status === 'WON' && session.winner) {
    const name = playerName(session, session.winner);
    return name === 'You' ? `You win! (${session.winner})` : `${name} wins!`;
  }
  if (session.status !== 'ACTIVE') return 'This game is not active.';
  if (aiThinking) return 'AI is thinking…';
  const name = playerName(session, session.activeSymbol);
  return name === 'You' ? `Your turn (${session.activeSymbol})` : `${name}'s turn`;
}

function winningCells(session: Session): string | null {
  if (!session.winningLine) return null;
  return session.winningLine.indices
    .map((index) => {
      const { row, col } = toPosition(index, session.boardSize);
      return `row ${row + 1} column ${col + 1}`;
    })
    .join(', ');
}

/** Turn or result announcement, both players with a text turn label, and the game details. */
export function GameStatus({ session, aiThinking }: GameStatusProps): React.ReactElement {
  const finished = isFinished(session);
  const line = winningCells(session);

  return (
    <div className={styles.status}>
      <div className={styles.banner} data-finished={finished || undefined} role="status" aria-live="polite">
        <p className={styles.headline}>{headline(session, aiThinking)}</p>
        {line && <p className={styles.line}>Winning line: {line}</p>}
      </div>

      <ul className={styles.players} aria-label="Players">
        {SYMBOLS.map((symbol) => {
          const active = session.status === 'ACTIVE' && session.activeSymbol === symbol;
          return (
            <li key={symbol} className={styles.player} aria-current={active || undefined}>
              <span className={styles.symbol} data-symbol={symbol}>
                {symbol}
              </span>
              <span>{playerName(session, symbol)}</span>
              {active && <span className={styles.turn}>▶ Current turn</span>}
              {session.winner === symbol && <span className={styles.turn}>★ Winner</span>}
            </li>
          );
        })}
      </ul>

      <dl className={styles.details}>
        <div>
          <dt>Mode</dt>
          <dd>{modeLabel(session.mode)}</dd>
        </div>
        <div>
          <dt>Board</dt>
          <dd>{boardSizeLabel(session.boardSize)}</dd>
        </div>
        <div>
          <dt>Moves</dt>
          <dd>{session.moves.length}</dd>
        </div>
        <div>
          <dt>Status</dt>
          <dd>{STATUS_LABELS[session.status]}</dd>
        </div>
      </dl>
    </div>
  );
}
