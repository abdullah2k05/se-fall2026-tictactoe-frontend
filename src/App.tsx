import React, { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import { AppHeader, type AppRoute } from './components/layout/AppHeader';
import { Notice } from './components/ui/Notice';
import type { GameConfig, Symbol } from './domain/types';
import { useGamePersistence } from './hooks/useGamePersistence';
import { gameReducer, initialGameState } from './state/gameReducer';
import { GameView } from './views/GameView';
import { HistoryView } from './views/HistoryView';
import { SetupView } from './views/SetupView';
import { StatisticsView } from './views/StatisticsView';

function parseHashRoute(hash: string): AppRoute {
  switch (hash) {
    case '#/game':
      return 'game';
    case '#/history':
      return 'history';
    case '#/statistics':
      return 'statistics';
    default:
      return 'setup';
  }
}

function hashForRoute(route: AppRoute): string {
  return route === 'setup' ? '#/' : `#/${route}`;
}

/** Root application shell managing routing, session state, and persistence status. */
export function App(): React.ReactElement {
  const [state, dispatch] = useReducer(gameReducer, initialGameState);
  const persistence = useGamePersistence(state, dispatch);
  const [playerNames, setPlayerNames] = useState<Record<Symbol, string>>({ X: '', O: '' });
  const [route, setRoute] = useState<AppRoute>(() =>
    typeof window !== 'undefined' ? parseHashRoute(window.location.hash) : 'setup',
  );
  const initializedRef = useRef(false);

  const navigate = useCallback((nextRoute: AppRoute) => {
    setRoute(nextRoute);
    if (typeof window !== 'undefined') {
      const targetHash = hashForRoute(nextRoute);
      if (window.location.hash !== targetHash) {
        window.location.hash = targetHash;
      }
    }
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onHashChange = () => {
      setRoute(parseHashRoute(window.location.hash));
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  useEffect(() => {
    if (!persistence.ready || initializedRef.current) return;
    initializedRef.current = true;
    if (state.session) {
      navigate('game');
    }
  }, [navigate, persistence.ready, state.session]);

  useEffect(() => {
    if (initializedRef.current && !state.session && route === 'game') {
      navigate('setup');
    }
  }, [navigate, route, state.session]);

  const handleConfigure = (patch: Partial<GameConfig>) => {
    dispatch({ type: 'configure', config: patch });
  };

  const handleStart = (firstSymbol: Symbol) => {
    dispatch({ type: 'configure', config: state.config });
    dispatch({ type: 'start', firstSymbol });
    navigate('game');
  };

  if (!persistence.ready) {
    return (
      <div className="app-shell">
        <main className="app-main">
          <section className="card" aria-busy="true">
            <p className="muted">Loading saved game data…</p>
          </section>
        </main>
      </div>
    );
  }

  const activeTurn =
    route === 'game' && state.session?.status === 'ACTIVE' ? state.session.activeSymbol : undefined;

  return (
    <div className="app-shell" data-turn={activeTurn}>
      <AppHeader
        route={route}
        hasSession={Boolean(state.session)}
        online={persistence.online}
        syncing={persistence.syncing}
        pendingCount={persistence.pendingCount}
        onNavigate={navigate}
      />

      <main className="app-main">
        {persistence.lastError && <Notice tone="error" message={persistence.lastError} />}

        {route === 'setup' && (
          <SetupView
            config={state.config}
            hasActiveSession={Boolean(state.session)}
            cacheReset={persistence.cacheReset}
            online={persistence.online}
            pendingCount={persistence.pendingCount}
            onConfigure={handleConfigure}
            onStart={handleStart}
            onOpenHistory={() => navigate('history')}
            onOpenStatistics={() => navigate('statistics')}
            playerNames={playerNames}
            onRenamePlayers={setPlayerNames}
          />
        )}

        {route === 'game' && (
          <GameView state={state} dispatch={dispatch} playerNames={playerNames} />
        )}
        {route === 'history' && (
          <HistoryView onBack={() => navigate('setup')} refreshKey={persistence.pendingCount} />
        )}
        {route === 'statistics' && (
          <StatisticsView onBack={() => navigate('setup')} refreshKey={persistence.pendingCount} />
        )}
      </main>
    </div>
  );
}

export default App;
