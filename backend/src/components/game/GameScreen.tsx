"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useLayoutEffect, useState } from "react";
import { BackToModes } from "@/components/game/BackToModes";
import { Board } from "@/components/game/Board";
import { ChatPanel } from "@/components/game/ChatPanel";
import { HintButton } from "@/components/game/HintButton";
import { TurnTimer } from "@/components/game/TurnTimer";
import { GameAfterword } from "@/components/game/GameAfterword";
import { Mark } from "@/components/game/Mark";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Notice } from "@/components/ui/Notice";
import { apiFetch, ApiClientError } from "@/lib/api/client";
import { getFinishedMessage, getFinishedReasonLabel } from "@/lib/games/presentation";
import { adaptivePollInterval } from "@/lib/games/poll";
import { useGame } from "@/lib/games/useGame";
import type { FinishedReason, GameState } from "@/lib/games/types";
import type { Mark as MarkType } from "@/lib/game/engine";

type PlayerDetails = {
  id: string | null;
  name: string;
  level: number | null;
  isComputer: boolean;
};

/** Optional fields are supplied by the richer game API contract as it lands on main. */
type LiveGameState = GameState & {
  players?: { X: PlayerDetails | null; O: PlayerDetails | null };
  you?: MarkType | null;
  version?: number;
  finishedReason?: FinishedReason | null;
};

function moveCount(game: LiveGameState): number {
  return game.version ?? game.board.filter((cell) => cell !== null).length;
}

function isNewerGame(candidate: LiveGameState, current: LiveGameState): boolean {
  const statusRank = (status: LiveGameState["status"]) =>
    status === "waiting" ? 0 : status === "in_progress" ? 1 : 2;
  if (statusRank(candidate.status) !== statusRank(current.status)) {
    return statusRank(candidate.status) > statusRank(current.status);
  }
  if (moveCount(candidate) !== moveCount(current)) {
    return moveCount(candidate) > moveCount(current);
  }
  return Date.parse(candidate.updatedAt) >= Date.parse(current.updatedAt);
}

function playerLabel(player: PlayerDetails | null | undefined, mark: MarkType): string {
  if (player?.name) return player.name;
  return mark === "X" ? "Player X" : "Player O";
}

/** "Vs computer (hard)" or "Online game ABC234" instead of the database id. */
function gameTitle(game: LiveGameState | null): string {
  if (!game) return "Game";
  if (game.mode === "ai") return `Vs computer${game.aiDifficulty ? ` · ${game.aiDifficulty}` : ""}`;
  return game.code ? `Online · ${game.code}` : "Online game";
}

function errorMessage(error: unknown): string {
  return error instanceof ApiClientError
    ? error.message
    : error instanceof Error
      ? error.message
      : "Something went wrong. Please try again.";
}

export function GameScreen({ id: routeId }: { id: string }) {
  // Play again swaps in the new game here instead of navigating, so only the board changes.
  // Follow the route again if the player navigates to a different game.
  const [id, setId] = useState(routeId);
  const [shownRouteId, setShownRouteId] = useState(routeId);
  if (routeId !== shownRouteId) {
    setShownRouteId(routeId);
    setId(routeId);
  }

  // Fast while waiting for the opponent, slower on your own turn (SCRUM-128).
  const { game: polledGame, loading, refresh } = useGame(id, adaptivePollInterval);
  const [optimisticGame, setOptimisticGame] = useState<LiveGameState | null>(null);
  const [movePending, setMovePending] = useState(false);
  const [resignPending, setResignPending] = useState(false);
  const [confirmResign, setConfirmResign] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [playAgainPending, setPlayAgainPending] = useState(false);
  const [hintCell, setHintCell] = useState<number | null>(null);
  const [startLevel, setStartLevel] = useState<{ id: string; level: number } | null>(null);
  const router = useRouter();

  // Next.js keeps this page's state after Play again opens the new game; clear "Starting…"
  // when the page is hidden so the button works if the player comes back to it.
  useLayoutEffect(() => {
    return () => setPlayAgainPending(false);
  }, []);

  // Right after Play again the poller and the optimistic copy may still hold the old game.
  const polledState = polledGame?.id === id ? (polledGame as LiveGameState) : null;
  const optimisticState = optimisticGame?.id === id ? optimisticGame : null;
  const game =
    optimisticState && (!polledState || isNewerGame(optimisticState, polledState))
      ? optimisticState
      : polledState;

  useEffect(() => {
    if (!message) return;
    const timer = window.setTimeout(() => setMessage(null), 3000);
    return () => window.clearTimeout(timer);
  }, [message]);

  async function playCell(cell: number) {
    if (!game || !game.you || game.status !== "in_progress" || game.turn !== game.you) return;
    setMessage(null);
    setHintCell(null);
    setMovePending(true);
    // Show the mark at once; the server's answer (with the computer's reply) replaces it.
    const you = game.you;
    setOptimisticGame({
      ...game,
      board: game.board.map((value, index) => (index === cell ? you : value)),
      turn: you === "X" ? "O" : "X",
      version: moveCount(game) + 1,
      updatedAt: new Date().toISOString(),
    });
    try {
      const next = await apiFetch<LiveGameState>(`/games/${encodeURIComponent(id)}/moves`, {
        method: "POST",
        body: JSON.stringify({ cell, version: moveCount(game) }),
      });
      setOptimisticGame(next);
      refresh(); // switch the poller to the opponent's turn right away
    } catch (error) {
      setOptimisticGame(null); // take the mark back
      setMessage(errorMessage(error));
      refresh();
    } finally {
      setMovePending(false);
    }
  }

  async function resign() {
    setMessage(null);
    setResignPending(true);
    try {
      const next = await apiFetch<LiveGameState>(`/games/${encodeURIComponent(id)}/resign`, {
        method: "POST",
      });
      setOptimisticGame(next);
      setConfirmResign(false);
    } catch (error) {
      setMessage(errorMessage(error));
    } finally {
      setResignPending(false);
    }
  }

  /**
   * Starts a fresh game with the same settings and shows it in place: only the board and game
   * details change, and the address bar is updated without a page navigation.
   */
  async function playAgain() {
    if (!game) return;
    if (game.mode !== "ai") {
      // An online rematch needs an opponent, so go straight to online matchmaking.
      router.push("/play/online");
      return;
    }
    setMessage(null);
    setPlayAgainPending(true);
    try {
      const next = await apiFetch<LiveGameState>("/games", {
        method: "POST",
        body: JSON.stringify({
          mode: "ai",
          aiDifficulty: game.aiDifficulty ?? undefined,
          playAs: game.you ?? undefined,
        }),
      });
      setOptimisticGame(next);
      setConfirmResign(false);
      setId(next.id);
      // Replace, not push: Back should leave the game screen rather than reopen the old game.
      window.history.replaceState(null, "", `/game/${encodeURIComponent(next.id)}`);
    } catch (error) {
      setMessage(errorMessage(error));
    } finally {
      setPlayAgainPending(false);
    }
  }

  async function copyInviteCode() {
    if (!game?.code) return;
    try {
      await navigator.clipboard.writeText(game.code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      setMessage("Could not copy the invite code. Please copy it manually.");
    }
  }

  const isYourTurn = Boolean(game?.you && game.turn === game.you);
  const boardDisabled =
    !game || game.status !== "in_progress" || !isYourTurn || movePending || resignPending;

  // The player's level when the game was running, to spot a level-up at the end (REQ-LEVEL-4).
  const liveLevel =
    game?.status === "in_progress" && game.you ? (game.players?.[game.you]?.level ?? null) : null;
  if (game && liveLevel !== null && startLevel?.id !== game.id) {
    setStartLevel({ id: game.id, level: liveLevel });
  }

  const finished = game?.status === "finished" || game?.status === "aborted";
  const won = Boolean(game && game.you && game.result === game.you);

  const resignControls = confirmResign ? (
    <div className="flex flex-wrap items-center gap-2">
      <span className="text-sm">Resign this game?</span>
      <Button
        type="button"
        size="sm"
        variant="danger"
        disabled={resignPending || movePending}
        onClick={resign}
      >
        {resignPending ? "Resigning…" : "Yes, resign"}
      </Button>
      <Button
        type="button"
        size="sm"
        variant="ghost"
        disabled={resignPending || movePending}
        onClick={() => setConfirmResign(false)}
      >
        Keep playing
      </Button>
    </div>
  ) : (
    <Button
      type="button"
      size="sm"
      variant="secondary"
      disabled={resignPending || movePending}
      onClick={() => setConfirmResign(true)}
    >
      Resign
    </Button>
  );

  return (
    <>
      <BackToModes />
      <div className="mb-6 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">{gameTitle(game)}</h1>
        {game?.tournamentId && (
          <Link
            href={`/tournaments/${game.tournamentId}`}
            className="text-sm text-muted underline underline-offset-2 hover:text-ink"
          >
            Tournament match · bracket
          </Link>
        )}
      </div>

      {message && (
        <Notice tone="error" className="mb-4">
          {message}
        </Notice>
      )}

      {!game && (
        <p role="status" className="text-muted">
          {loading ? "Loading game…" : "Waiting for game details…"}
        </p>
      )}

      {game?.status === "waiting" && (
        <div className="mx-auto max-w-md py-6 text-center sm:py-10">
          <p className="text-sm text-muted">Send this code to your friend</p>
          <p className="my-5 font-mono text-5xl font-semibold tracking-[0.18em] sm:text-6xl">
            {game.code ?? "—"}
          </p>
          <Button type="button" variant="secondary" onClick={copyInviteCode} disabled={!game.code}>
            {copied ? "Copied" : "Copy code"}
          </Button>
          <p className="mt-8 text-sm text-muted" role="status">
            Waiting for them to join<span className="motion-safe:animate-pulse">…</span>
          </p>
        </div>
      )}

      {game && (game.status === "in_progress" || finished) && (
        <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_20rem] lg:gap-12">
          <div className="min-w-0 space-y-5">
            <div className="grid grid-cols-2 border-y border-line">
              {(["X", "O"] as const).map((mark) => {
                const player = game.players?.[mark];
                const toMove = game.status === "in_progress" && game.turn === mark;
                return (
                  <div
                    key={mark}
                    className={`flex min-w-0 items-center gap-3 border-b-2 py-3 ${mark === "O" ? "border-l border-l-line pl-3 sm:pl-4" : "pr-3"} ${
                      toMove ? (mark === "X" ? "border-b-x" : "border-b-o") : "border-b-transparent"
                    }`}
                  >
                    <Mark mark={mark} animate={false} className="size-6 shrink-0 sm:size-7" />
                    <div className="min-w-0">
                      <p className="truncate font-medium">
                        {playerLabel(player, mark)}
                        {game.you === mark && (
                          <span className="font-normal text-muted"> (you)</span>
                        )}
                      </p>
                      <p className="truncate font-mono text-xs text-muted">
                        {player?.isComputer
                          ? "computer"
                          : player?.level == null
                            ? "—"
                            : `level ${player.level}`}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>

            {game.status === "in_progress" ? (
              <div className="space-y-3">
                <p aria-live="polite" className="text-lg font-semibold">
                  {isYourTurn
                    ? "Your move"
                    : `Waiting for ${playerLabel(game.players?.[game.turn], game.turn)}`}
                </p>
                <TurnTimer deadline={game.turnDeadline ?? null} yourTurn={isYourTurn} />
              </div>
            ) : (
              <div className="space-y-1" role="status">
                <p
                  className={`text-3xl font-semibold tracking-tight ${
                    game.you && game.result && game.result !== "draw"
                      ? won
                        ? "text-ok"
                        : "text-bad"
                      : ""
                  }`}
                >
                  {game.status === "aborted"
                    ? "Game ended"
                    : getFinishedMessage(game.result, game.you ?? null)}
                </p>
                {game.finishedReason && (
                  <p className="text-sm text-muted">
                    {getFinishedReasonLabel(game.finishedReason)}
                  </p>
                )}
                {game.status === "aborted" && (
                  <p className="text-sm text-muted">Nobody gets a win or a loss for this game.</p>
                )}
              </div>
            )}

            <div className="py-2">
              <Board
                board={game.board}
                onCellClick={playCell}
                winningLine={game.winningLine ?? undefined}
                disabled={boardDisabled}
                highlight={isYourTurn ? hintCell : null}
              />
            </div>

            {finished ? (
              <div className="space-y-4">
                <GameAfterword
                  key={game.id}
                  won={won}
                  startLevel={startLevel?.id === game.id ? startLevel.level : null}
                />
                <div className="grid grid-cols-2 gap-2 sm:flex">
                  <Button type="button" onClick={playAgain} disabled={playAgainPending}>
                    {playAgainPending
                      ? "Starting…"
                      : game.mode === "ai"
                        ? "Play again"
                        : "Find a new game"}
                  </Button>
                  <ButtonLink href="/play" variant="secondary">
                    All games
                  </ButtonLink>
                </div>
              </div>
            ) : (
              <div className="flex flex-wrap items-start justify-between gap-3 lg:hidden">
                {game.mode === "ai" && game.you && (
                  <div className="w-40">
                    <HintButton
                      board={game.board}
                      mark={game.you}
                      startMark={game.startMark}
                      disabled={!isYourTurn || movePending || resignPending}
                      onHint={setHintCell}
                    />
                  </div>
                )}
                <div className="ml-auto">{resignControls}</div>
              </div>
            )}
          </div>

          <aside className="min-w-0 space-y-6">
            {game.status === "in_progress" && (
              <div className="hidden space-y-5 lg:block">
                {game.mode === "ai" && game.you && (
                  <div className="space-y-2">
                    <h2 className="text-sm font-semibold">Stuck?</h2>
                    <HintButton
                      board={game.board}
                      mark={game.you}
                      startMark={game.startMark}
                      disabled={!isYourTurn || movePending || resignPending}
                      onHint={setHintCell}
                    />
                  </div>
                )}
                <div className="border-t border-line pt-5">{resignControls}</div>
              </div>
            )}
            {game.mode === "online" && <ChatPanel gameId={game.id} />}
            {game.mode === "ai" && finished && (
              <p className="hidden text-sm text-muted lg:block">
                Computer games count towards your record like online games.
              </p>
            )}
          </aside>
        </div>
      )}
    </>
  );
}
