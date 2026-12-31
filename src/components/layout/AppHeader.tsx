import React from 'react';

export type AppRoute = 'setup' | 'game' | 'history' | 'statistics';

export interface AppHeaderProps {
  route: AppRoute;
  hasSession: boolean;
  online: boolean;
  syncing: boolean;
  pendingCount: number;
  onNavigate: (route: AppRoute) => void;
}

/** Shared top navigation bar with route links and text-labeled connectivity status. */
export function AppHeader({
  route,
  hasSession,
  online,
  syncing,
  pendingCount,
  onNavigate,
}: AppHeaderProps): React.ReactElement {
  return (
    <header className="app-header">
      <div className="header-inner">
        <h1 className="brand-title">
          <span className="brand-mark" aria-hidden="true">
            XO
          </span>
          <span>Tic-Tac-Toe</span>
        </h1>

        <nav className="nav-links" aria-label="Primary navigation">
          <button
            type="button"
            className={`btn ${route === 'setup' ? 'btn-active' : ''}`}
            aria-current={route === 'setup' ? 'page' : undefined}
            onClick={() => onNavigate('setup')}
          >
            Setup
          </button>
          {hasSession && (
            <button
              type="button"
              className={`btn ${route === 'game' ? 'btn-active' : ''}`}
              aria-current={route === 'game' ? 'page' : undefined}
              onClick={() => onNavigate('game')}
            >
              Game
            </button>
          )}
          <button
            type="button"
            className={`btn ${route === 'history' ? 'btn-active' : ''}`}
            aria-current={route === 'history' ? 'page' : undefined}
            onClick={() => onNavigate('history')}
          >
            History
          </button>
          <button
            type="button"
            className={`btn ${route === 'statistics' ? 'btn-active' : ''}`}
            aria-current={route === 'statistics' ? 'page' : undefined}
            onClick={() => onNavigate('statistics')}
          >
            Statistics
          </button>
        </nav>

        <div className="header-status">
          <span className="status-pill" data-online={online} aria-live="polite">
            <span className="status-dot" aria-hidden="true" />
            <span>{online ? 'Online' : 'Offline'}</span>
          </span>
          {syncing && <span className="status-pill">Syncing…</span>}
          {pendingCount > 0 && (
            <span className="status-pill">Pending sync: {pendingCount}</span>
          )}
        </div>
      </div>
    </header>
  );
}
