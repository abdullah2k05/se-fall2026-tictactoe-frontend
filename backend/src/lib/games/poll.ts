import { isFinished, type GameState } from "./types";

export const DEFAULT_POLL_INTERVAL_MS = 2000;

/** A fixed delay, or one chosen from the latest game (null before the first answer). */
export type PollInterval = number | ((game: GameState | null) => number);

type PollOptions = {
  fetchGame: () => Promise<GameState>;
  onUpdate: (game: GameState) => void;
  onError?: (error: unknown) => void;
  intervalMs?: PollInterval;
};

/** Stops polling. `refresh()` asks for the game again right away (e.g. after playing a move). */
export type PollHandle = (() => void) & { refresh: () => void };

/**
 * How often the game screen asks for the game (SCRUM-128): every 0.5 s while waiting for the
 * opponent's move, more slowly on your own turn (only the clock or a resignation can change then)
 * and in games against the computer, whose reply comes back with your own move.
 */
export function adaptivePollInterval(game: GameState | null): number {
  if (!game || game.status !== "in_progress") return 1000;
  if (game.mode === "ai") return 2000;
  return game.you && game.turn === game.you ? 1500 : 500;
}

/**
 * Fetches a game now and then again after each delay until it is finished or aborted.
 * Returns a function that stops polling. A failed request is reported and polling carries on,
 * so a short network problem does not freeze the board. Plain TypeScript (no React), so it is
 * unit tested directly; `useGame` is the React wrapper.
 */
export function pollGame({
  fetchGame,
  onUpdate,
  onError,
  intervalMs = DEFAULT_POLL_INTERVAL_MS,
}: PollOptions): PollHandle {
  let stopped = false;
  let running = false;
  let again = false; // a refresh arrived while a request was running
  let timer: ReturnType<typeof setTimeout> | undefined;
  let last: GameState | null = null;

  const delay = () => (typeof intervalMs === "function" ? intervalMs(last) : intervalMs);

  const tick = async () => {
    if (stopped) return;
    if (running) {
      again = true;
      return;
    }
    running = true;
    again = false;
    clearTimeout(timer);
    try {
      const game = await fetchGame();
      if (stopped) return;
      last = game;
      onUpdate(game);
      if (isFinished(game)) return;
    } catch (error) {
      if (stopped) return;
      onError?.(error);
    } finally {
      running = false;
    }
    timer = setTimeout(tick, again ? 0 : delay());
  };

  void tick();

  const stop = (() => {
    stopped = true;
    if (timer) clearTimeout(timer);
  }) as PollHandle;
  stop.refresh = () => void tick();
  return stop;
}
