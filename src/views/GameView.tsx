import React, { useEffect, useState, type Dispatch } from 'react';
import { computeMove } from '../ai/ai';
import { Board } from '../components/game/Board';
import { GameControls } from '../components/game/GameControls';
import { GameStatus } from '../components/game/GameStatus';
import { ScoreStrip } from '../components/game/ScoreStrip';
import { isFinished } from '../components/game/labels';
import { Notice } from '../components/ui/Notice';
import type { Session, Symbol } from '../domain/types';
import type { GameAction, GameState } from '../state/gameReducer';
import styles from './GameView.module.css';

export interface GameViewProps {
  state: GameState;
  dispatch: Dispatch<GameAction>;
  playerNames?: Partial<Record<Symbol, string>>;
}

/** Short pause before the search so "AI is thinking" is painted and can be read. */
export const AI_MOVE_DELAY_MS = 300;

function isAiTurn(session: Session | null): boolean {
  return session?.mode === 'ai' && session.status === 'ACTIVE' && session.activeSymbol === session.aiSymbol;
}

/** Runs one AI move per AI turn. Returns true when the AI could not find a move. */
function useAiTurn(session: Session | null, aiToken: number, dispatch: Dispatch<GameAction>): boolean {
  const [stuckSession, setStuckSession] = useState<Session | null>(null);

  useEffect(() => {
    if (!session?.aiSymbol || !isAiTurn(session)) return;
    const { board, aiSymbol, boardSize } = session;

    dispatch({ type: 'beginAiTurn', token: aiToken });
    const timer = setTimeout(() => {
      const index = computeMove(board, aiSymbol, boardSize);
      if (index === null) setStuckSession(session);
      else dispatch({ type: 'completeAiTurn', index, token: aiToken });
    }, AI_MOVE_DELAY_MS);

    // A move, restart, cancel or unmount drops the pending turn; the token guards the rest.
    return () => clearTimeout(timer);
  }, [session, aiToken, dispatch]);

  return stuckSession !== null && stuckSession === session;
}

/** Playable game screen. Renders reducer state and dispatches actions; it holds no game rules. */
export function GameView({ state, dispatch, playerNames }: GameViewProps): React.ReactElement {
  const { config, session, aiToken, notice } = state;
  const aiStuck = useAiTurn(session, aiToken, dispatch);

  if (!session) {
    return (
      <section className="card" aria-labelledby="game-heading">
        <h2 id="game-heading" className="card-title">
          Game
        </h2>
        <p className="muted">No active game. Start a new game from Setup.</p>
      </section>
    );
  }

  const aiThinking = !aiStuck && (state.aiThinking || isAiTurn(session));

  // A session restored after a refresh does not restore `config`, which Restart and Setup use.
  const keepSessionConfig = () => {
    const { mode, boardSize, humanSymbol } = session;
    if (config.mode !== mode || config.boardSize !== boardSize || config.humanSymbol !== humanSymbol) {
      dispatch({ type: 'configure', config: { mode, boardSize, humanSymbol } });
    }
  };

  const handleRestart = () => {
    keepSessionConfig();
    dispatch({ type: 'restart', firstSymbol: Math.random() < 0.5 ? 'X' : 'O' });
  };

  const handleLeave = (type: 'cancel' | 'newGame') => {
    keepSessionConfig();
    dispatch({ type });
  };

  return (
    <section className={`card ${styles.game}`} aria-label="Game">
      <GameStatus session={session} aiThinking={aiThinking} playerNames={playerNames} />
      <Board
        board={session.board}
        boardSize={session.boardSize}
        winningLine={session.winningLine}
        locked={aiThinking || session.status !== 'ACTIVE'}
        onCellSelect={(index) => dispatch({ type: 'move', index })}
      />
      {notice && (
        <Notice tone="warning" message={notice} onDismiss={() => dispatch({ type: 'dismissNotice' })} />
      )}
      {aiStuck && <Notice tone="error" message="The AI could not find a move. Restart or cancel this game." />}
      <GameControls
        finished={isFinished(session)}
        hasMoves={session.moves.length > 0}
        onRestart={handleRestart}
        onCancel={() => handleLeave('cancel')}
        onNewGame={() => handleLeave('newGame')}
      />
      <ScoreStrip session={session} lastCompleted={state.lastCompleted} />
    </section>
  );
}
