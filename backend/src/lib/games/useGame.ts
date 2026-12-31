"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { apiFetch } from "@/lib/api/client";
import { DEFAULT_POLL_INTERVAL_MS, pollGame, type PollHandle, type PollInterval } from "./poll";
import type { GameState } from "./types";

/**
 * Keeps the state of one game up to date by polling GET /games/{id}. Polling stops when the game
 * is finished or aborted, and when the component unmounts. `intervalMs` may be a function of the
 * latest game (see `adaptivePollInterval`); keep it stable (a module-level function or a number).
 * `refresh()` polls right away, e.g. after a move; `setGame` shows a state the caller already has.
 */
export function useGame(id: string | null, intervalMs: PollInterval = DEFAULT_POLL_INTERVAL_MS) {
  const [game, setGame] = useState<GameState | null>(null);
  const [error, setError] = useState<Error | null>(null);
  const handle = useRef<PollHandle | null>(null);

  useEffect(() => {
    if (!id) return;
    const poll = pollGame({
      fetchGame: () => apiFetch<GameState>(`/games/${encodeURIComponent(id)}`),
      onUpdate: (next) => {
        setGame(next);
        setError(null);
      },
      onError: (err) => setError(err instanceof Error ? err : new Error(String(err))),
      intervalMs,
    });
    handle.current = poll;
    return () => {
      poll();
      if (handle.current === poll) handle.current = null;
    };
  }, [id, intervalMs]);

  const refresh = useCallback(() => handle.current?.refresh(), []);

  return {
    game,
    error,
    setGame,
    refresh,
    loading: id !== null && game === null && error === null,
  };
}
