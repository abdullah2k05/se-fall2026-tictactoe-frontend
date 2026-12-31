"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/Button";
import { inputClass } from "@/components/ui/Field";
import { Notice } from "@/components/ui/Notice";
import { apiFetch, ApiClientError } from "@/lib/api/client";
import { normalizeInviteCode } from "@/lib/games/code";
import type { GameState } from "@/lib/games/types";

type ActionError = { code: string; message: string };
type QueueResponse = { status: "idle" | "waiting" } | { status: "matched"; gameId: string };

const QUEUE_POLL_INTERVAL_MS = 2000;
const COMPUTER_FALLBACK_DELAY_MS = 30_000;

function getActionError(error: unknown): ActionError {
  if (error instanceof ApiClientError) {
    return { code: error.code, message: error.message };
  }
  if (error instanceof Error) return { code: "INTERNAL_ERROR", message: error.message };
  return { code: "INTERNAL_ERROR", message: "Something went wrong. Please try again." };
}

function ActionErrorMessage({ error }: { error: ActionError | null }) {
  if (!error) return null;

  if (error.code === "UNAUTHORIZED") {
    return (
      <Notice tone="error">
        Log in or play as a guest first.{" "}
        <Link href="/login" className="font-medium underline underline-offset-2">
          Log in
        </Link>
      </Notice>
    );
  }

  return <Notice tone="error">{error.message}</Notice>;
}

export function OnlinePlayActions() {
  const router = useRouter();
  const [code, setCode] = useState("");
  const [createPending, setCreatePending] = useState(false);
  const [joinPending, setJoinPending] = useState(false);
  const [createError, setCreateError] = useState<ActionError | null>(null);
  const [joinError, setJoinError] = useState<ActionError | null>(null);
  const [queueError, setQueueError] = useState<ActionError | null>(null);
  const [queuePending, setQueuePending] = useState(false);
  const [searching, setSearching] = useState(false);
  const [searchStartedAt, setSearchStartedAt] = useState<number | null>(null);
  const [showComputerFallback, setShowComputerFallback] = useState(false);
  const [fallbackPending, setFallbackPending] = useState(false);

  useEffect(() => {
    if (!searching) return;

    let active = true;
    let timer: number | undefined;

    async function pollQueue() {
      try {
        const result = await apiFetch<QueueResponse>("/matchmaking/queue");
        if (!active) return;
        setQueueError(null);
        if (result.status === "matched") {
          active = false;
          setSearching(false);
          setSearchStartedAt(null);
          router.push(`/game/${encodeURIComponent(result.gameId)}`);
          return;
        }
        if (result.status === "idle") {
          active = false;
          setSearching(false);
          setSearchStartedAt(null);
          setShowComputerFallback(false);
          return;
        }
      } catch (error) {
        if (active) setQueueError(getActionError(error));
      }

      if (active) timer = window.setTimeout(() => void pollQueue(), QUEUE_POLL_INTERVAL_MS);
    }

    timer = window.setTimeout(() => void pollQueue(), QUEUE_POLL_INTERVAL_MS);
    return () => {
      active = false;
      if (timer !== undefined) window.clearTimeout(timer);
    };
  }, [router, searching]);

  useEffect(() => {
    if (!searching || searchStartedAt === null) return;

    const remaining = COMPUTER_FALLBACK_DELAY_MS - (Date.now() - searchStartedAt);
    const timer = window.setTimeout(() => setShowComputerFallback(true), Math.max(0, remaining));
    return () => window.clearTimeout(timer);
  }, [searchStartedAt, searching]);

  async function startQuickMatch() {
    setQueueError(null);
    setQueuePending(true);
    try {
      const result = await apiFetch<QueueResponse>("/matchmaking/queue", { method: "POST" });
      if (result.status === "matched") {
        router.push(`/game/${encodeURIComponent(result.gameId)}`);
        return;
      }
      setSearchStartedAt(Date.now());
      setShowComputerFallback(false);
      setSearching(true);
    } catch (error) {
      setQueueError(getActionError(error));
    } finally {
      setQueuePending(false);
    }
  }

  async function cancelQuickMatch() {
    setQueueError(null);
    setQueuePending(true);
    try {
      const result = await apiFetch<QueueResponse>("/matchmaking/queue", { method: "DELETE" });
      if (result.status === "matched") {
        router.push(`/game/${encodeURIComponent(result.gameId)}`);
      }
      setSearching(false);
      setSearchStartedAt(null);
      setShowComputerFallback(false);
    } catch (error) {
      setQueueError(getActionError(error));
    } finally {
      setQueuePending(false);
    }
  }

  async function playComputerInstead() {
    setQueueError(null);
    setFallbackPending(true);
    try {
      const queueResult = await apiFetch<QueueResponse>("/matchmaking/queue", {
        method: "DELETE",
      });
      if (queueResult.status === "matched") {
        setSearching(false);
        router.push(`/game/${encodeURIComponent(queueResult.gameId)}`);
        return;
      }
      if (queueResult.status !== "idle") {
        throw new Error("Your match is being finalized. Please wait a moment.");
      }

      setSearching(false);
      setSearchStartedAt(null);
      setShowComputerFallback(false);
      const game = await apiFetch<GameState>("/games", {
        method: "POST",
        body: JSON.stringify({ mode: "ai" }),
      });
      router.push(`/game/${encodeURIComponent(game.id)}`);
    } catch (error) {
      setQueueError(getActionError(error));
    } finally {
      setFallbackPending(false);
    }
  }

  async function createGame() {
    setCreateError(null);
    setCreatePending(true);
    try {
      const game = await apiFetch<GameState>("/games", {
        method: "POST",
        body: JSON.stringify({ mode: "online" }),
      });
      router.push(`/game/${encodeURIComponent(game.id)}`);
    } catch (error) {
      setCreateError(getActionError(error));
    } finally {
      setCreatePending(false);
    }
  }

  async function joinGame(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setJoinError(null);
    setJoinPending(true);
    try {
      const game = await apiFetch<GameState>("/games/join", {
        method: "POST",
        body: JSON.stringify({ code: normalizeInviteCode(code) }),
      });
      router.push(`/game/${encodeURIComponent(game.id)}`);
    } catch (error) {
      setJoinError(getActionError(error));
    } finally {
      setJoinPending(false);
    }
  }

  return (
    <div className="grid border-t border-line md:grid-cols-3">
      <section className="space-y-3 border-b border-line py-6 md:border-b-0 md:pr-8">
        <h2 className="font-semibold">Quick match</h2>
        <p className="text-[15px] text-muted">Get paired with the next player who is looking.</p>
        {!searching ? (
          <Button
            type="button"
            className="w-full"
            disabled={queuePending}
            onClick={startQuickMatch}
          >
            {queuePending ? "Joining…" : "Find an opponent"}
          </Button>
        ) : (
          <div className="space-y-3">
            <p className="flex items-center gap-2 text-sm font-medium" role="status">
              <span className="size-2 rounded-full bg-ok motion-safe:animate-pulse" />
              Looking for an opponent…
            </p>
            <Button
              type="button"
              variant="secondary"
              className="w-full"
              disabled={queuePending || fallbackPending}
              onClick={cancelQuickMatch}
            >
              {queuePending ? "Canceling…" : "Cancel"}
            </Button>
            {showComputerFallback && (
              <Button
                type="button"
                className="w-full"
                disabled={queuePending || fallbackPending}
                onClick={playComputerInstead}
              >
                {fallbackPending ? "Starting…" : "Play the computer instead"}
              </Button>
            )}
          </div>
        )}
        <ActionErrorMessage error={queueError} />
      </section>

      <section className="space-y-3 border-b border-line py-6 md:border-b-0 md:border-l md:px-8">
        <h2 className="font-semibold">Invite a friend</h2>
        <p className="text-[15px] text-muted">Create a game and send them the code.</p>
        <Button
          type="button"
          variant="secondary"
          className="w-full"
          disabled={createPending}
          onClick={createGame}
        >
          {createPending ? "Creating…" : "Create game"}
        </Button>
        <ActionErrorMessage error={createError} />
      </section>

      <section className="space-y-3 py-6 md:border-l md:pl-8">
        <h2 className="font-semibold">Join with a code</h2>
        <p className="text-[15px] text-muted">Got a code from a friend? Enter it here.</p>
        <form className="flex gap-2" onSubmit={joinGame}>
          <label htmlFor="invite-code" className="sr-only">
            Game code
          </label>
          <input
            id="invite-code"
            name="code"
            type="text"
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            value={code}
            onChange={(event) => setCode(event.target.value)}
            placeholder="ABC234"
            required
            className={`${inputClass} font-mono tracking-widest uppercase placeholder:tracking-widest`}
          />
          <Button
            type="submit"
            variant="secondary"
            disabled={joinPending || !normalizeInviteCode(code)}
          >
            {joinPending ? "Joining…" : "Join"}
          </Button>
        </form>
        <ActionErrorMessage error={joinError} />
      </section>
    </div>
  );
}
