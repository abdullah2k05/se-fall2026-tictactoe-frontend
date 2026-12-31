import React, { useState } from 'react';
import { BoardPreview } from '../components/ui/BoardPreview';
import { Notice } from '../components/ui/Notice';
import {
  type BoardSize,
  type GameConfig,
  type GameMode,
  type Symbol,
  DEFAULT_CONFIG,
  isBoardSize,
  isGameMode,
  isSymbol,
  opponentOf,
} from '../domain/types';

export interface SetupViewProps {
  config: GameConfig;
  hasActiveSession: boolean;
  cacheReset: boolean;
  online: boolean;
  pendingCount: number;
  onConfigure: (patch: Partial<GameConfig>) => void;
  onStart: (firstSymbol: Symbol) => void;
  onOpenHistory: () => void;
  onOpenStatistics: () => void;
  playerNames?: Record<Symbol, string>;
  onRenamePlayers?: (names: Record<Symbol, string>) => void;
}

function isValidConfig(config: GameConfig): boolean {
  return isGameMode(config.mode) && isBoardSize(config.boardSize) && isSymbol(config.humanSymbol);
}

/** Game configuration screen for choosing mode, board size, and starting symbol. */
export function SetupView({
  config,
  hasActiveSession,
  cacheReset,
  online,
  pendingCount,
  onConfigure,
  onStart,
  onOpenHistory,
  onOpenStatistics,
  playerNames = { X: '', O: '' },
  onRenamePlayers,
}: SetupViewProps): React.ReactElement {
  const [validationMessage, setValidationMessage] = useState<string | null>(null);

  const safeBoardSize: BoardSize = isBoardSize(config.boardSize) ? config.boardSize : DEFAULT_CONFIG.boardSize;
  const safeMode: GameMode = isGameMode(config.mode) ? config.mode : DEFAULT_CONFIG.mode;
  const safeSymbol: Symbol = isSymbol(config.humanSymbol) ? config.humanSymbol : DEFAULT_CONFIG.humanSymbol;

  const handleModeChange = (mode: GameMode) => {
    setValidationMessage(null);
    onConfigure({ mode });
  };

  const handleSizeChange = (boardSize: BoardSize) => {
    setValidationMessage(null);
    onConfigure({ boardSize });
  };

  const handleSymbolChange = (humanSymbol: Symbol) => {
    setValidationMessage(null);
    onConfigure({ humanSymbol });
  };

  const handleStart = () => {
    if (!isValidConfig(config)) {
      onConfigure(DEFAULT_CONFIG);
      setValidationMessage('Invalid configuration; default settings applied.');
      return;
    }
    const firstSymbol: Symbol = Math.random() < 0.5 ? 'X' : 'O';
    setValidationMessage(null);
    onStart(firstSymbol);
  };

  const handleCancel = () => {
    setValidationMessage(null);
    onConfigure(DEFAULT_CONFIG);
  };

  return (
    <section className="card" aria-labelledby="setup-heading">
      <h2 id="setup-heading" className="card-title">
        New Game Setup
      </h2>

      {cacheReset && (
        <Notice tone="warning" message="Saved data could not be read and was reset." />
      )}
      {validationMessage && (
        <Notice
          tone="warning"
          message={validationMessage}
          onDismiss={() => setValidationMessage(null)}
        />
      )}
      {hasActiveSession && (
        <Notice
          tone="info"
          message="A game is currently active. Finish, restart, or cancel it before changing settings."
        />
      )}

      <div className="setup-grid">
        <div>
          <fieldset className="option-group" disabled={hasActiveSession}>
            <legend>Game Mode</legend>
            <div className="option-row">
              <button
                type="button"
                className={`btn ${safeMode === 'friend' ? 'btn-active' : ''}`}
                aria-pressed={safeMode === 'friend'}
                disabled={hasActiveSession}
                onClick={() => handleModeChange('friend')}
              >
                Play with Friend
              </button>
              <button
                type="button"
                className={`btn ${safeMode === 'ai' ? 'btn-active' : ''}`}
                aria-pressed={safeMode === 'ai'}
                disabled={hasActiveSession}
                onClick={() => handleModeChange('ai')}
              >
                Play with AI
              </button>
            </div>
          </fieldset>

          <fieldset className="option-group" disabled={hasActiveSession}>
            <legend>Board Size</legend>
            <div className="option-row">
              <button
                type="button"
                className={`btn ${safeBoardSize === 3 ? 'btn-active' : ''}`}
                aria-pressed={safeBoardSize === 3}
                disabled={hasActiveSession}
                onClick={() => handleSizeChange(3)}
              >
                3×3
              </button>
              <button
                type="button"
                className={`btn ${safeBoardSize === 4 ? 'btn-active' : ''}`}
                aria-pressed={safeBoardSize === 4}
                disabled={hasActiveSession}
                onClick={() => handleSizeChange(4)}
              >
                4×4
              </button>
            </div>
          </fieldset>

          <fieldset className="option-group" disabled={hasActiveSession}>
            <legend>Your Symbol</legend>
            <div className="option-row">
              <button
                type="button"
                className={`btn ${safeSymbol === 'X' ? 'btn-active' : ''}`}
                aria-pressed={safeSymbol === 'X'}
                disabled={hasActiveSession}
                onClick={() => handleSymbolChange('X')}
              >
                X
              </button>
              <button
                type="button"
                className={`btn ${safeSymbol === 'O' ? 'btn-active' : ''}`}
                aria-pressed={safeSymbol === 'O'}
                disabled={hasActiveSession}
                onClick={() => handleSymbolChange('O')}
              >
                O
              </button>
            </div>
          </fieldset>

          {safeMode === 'ai' && (
            <p className="muted">
              AI plays as <strong>{opponentOf(safeSymbol)}</strong>. First turn is chosen randomly.
            </p>
          )}
          {safeMode === 'friend' && (
            <p className="muted">
              Two players share this device. First turn is chosen randomly.
            </p>
          )}

          {onRenamePlayers && (
            <fieldset className="option-group" disabled={hasActiveSession} style={{ marginTop: '0.75rem' }}>
              <legend>Player Names (Optional)</legend>
              <div className="player-names-row">
                {(safeMode === 'friend' || safeSymbol === 'X') && (
                  <label className="filter-field">
                    <span>Player X</span>
                    <input
                      type="text"
                      maxLength={20}
                      placeholder="Player X"
                      value={playerNames.X}
                      disabled={hasActiveSession}
                      onChange={(event) =>
                        onRenamePlayers({ ...playerNames, X: event.target.value })
                      }
                    />
                  </label>
                )}
                {(safeMode === 'friend' || safeSymbol === 'O') && (
                  <label className="filter-field">
                    <span>Player O</span>
                    <input
                      type="text"
                      maxLength={20}
                      placeholder="Player O"
                      value={playerNames.O}
                      disabled={hasActiveSession}
                      onChange={(event) =>
                        onRenamePlayers({ ...playerNames, O: event.target.value })
                      }
                    />
                  </label>
                )}
              </div>
            </fieldset>
          )}

          <div
            className="action-row"
            title={
              hasActiveSession
                ? 'End or restart the active game before changing settings.'
                : undefined
            }
          >
            <button
              type="button"
              className="btn btn-primary"
              disabled={hasActiveSession}
              onClick={handleStart}
            >
              Start Game
            </button>
            <button
              type="button"
              className="btn"
              disabled={hasActiveSession}
              onClick={handleCancel}
            >
              Cancel
            </button>
            <button type="button" className="btn" onClick={onOpenHistory}>
              History
            </button>
            <button type="button" className="btn" onClick={onOpenStatistics}>
              Statistics
            </button>
          </div>
        </div>

        <div>
          <h3 className="card-title">Board Preview ({safeBoardSize}×{safeBoardSize})</h3>
          <BoardPreview boardSize={safeBoardSize} />
          <p className="muted" style={{ marginTop: '0.75rem' }}>
            Status: {online ? 'Online' : 'Offline'}
            {pendingCount > 0 ? ` · ${pendingCount} pending sync` : ''}
          </p>
        </div>
      </div>
    </section>
  );
}
