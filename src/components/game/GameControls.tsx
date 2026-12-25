import React, { useEffect, useRef, useState } from 'react';
import styles from './GameControls.module.css';

export interface GameControlsProps {
  finished: boolean;
  hasMoves: boolean;
  onRestart: () => void;
  onCancel: () => void;
  onNewGame: () => void;
}

type Confirmation = 'restart' | 'cancel';

const CONFIRM_TEXT: Record<Confirmation, { question: string; confirm: string }> = {
  restart: { question: 'Restart this game? The current moves will be lost.', confirm: 'Yes, restart' },
  cancel: { question: 'Cancel this game? The current moves will be lost.', confirm: 'Yes, cancel game' },
};

/** Restart and Cancel during a game (confirmed inline once moves exist), New Game after it. */
export function GameControls({
  finished,
  hasMoves,
  onRestart,
  onCancel,
  onNewGame,
}: GameControlsProps): React.ReactElement {
  const [confirming, setConfirming] = useState<Confirmation | null>(null);
  const restartRef = useRef<HTMLButtonElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);
  const keepRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (confirming) keepRef.current?.focus();
  }, [confirming]);

  if (finished) {
    return (
      <div className={`action-row ${styles.controls}`}>
        <button type="button" className="btn btn-primary" onClick={onNewGame}>
          New Game
        </button>
      </div>
    );
  }

  const run = (action: Confirmation) => (action === 'restart' ? onRestart() : onCancel());

  const request = (action: Confirmation) => {
    if (hasMoves) setConfirming(action);
    else run(action);
  };

  const close = () => {
    (confirming === 'cancel' ? cancelRef : restartRef).current?.focus();
    setConfirming(null);
  };

  const confirm = () => {
    if (!confirming) return;
    close();
    run(confirming);
  };

  return (
    <div>
      <div className={`action-row ${styles.controls}`}>
        <button ref={restartRef} type="button" className="btn" onClick={() => request('restart')}>
          Restart
        </button>
        <button ref={cancelRef} type="button" className="btn" onClick={() => request('cancel')}>
          Cancel Game
        </button>
      </div>

      {confirming && (
        <div
          className={styles.confirm}
          role="alertdialog"
          aria-labelledby="game-confirm-question"
          onKeyDown={(event) => {
            if (event.key === 'Escape') close();
          }}
        >
          <p id="game-confirm-question" className={styles.question}>
            {CONFIRM_TEXT[confirming].question}
          </p>
          <div className={styles.confirmActions}>
            <button ref={keepRef} type="button" className="btn" onClick={close}>
              Keep playing
            </button>
            <button type="button" className="btn btn-primary" onClick={confirm}>
              {CONFIRM_TEXT[confirming].confirm}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
