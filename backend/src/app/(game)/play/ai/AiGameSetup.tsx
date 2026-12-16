"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useLayoutEffect, useState } from "react";
import { Mark } from "@/components/game/Mark";
import { Button } from "@/components/ui/Button";
import { Notice } from "@/components/ui/Notice";
import { DIFFICULTIES, type Difficulty } from "@/lib/ai";
import { apiFetch, ApiClientError } from "@/lib/api/client";
import type { Mark as MarkType } from "@/lib/game/engine";
import type { GameState } from "@/lib/games/types";

/** One line per level, matching how the AI plays (REQ-AI-4, REQ-AI-5, REQ-AI-6). */
const DIFFICULTY_INFO: Record<Difficulty, string> = {
  easy: "Random moves, sometimes misses a win. Good for warming up.",
  medium: "Takes a win when it sees one and blocks yours.",
  hard: "Never loses. A draw is the best you can get.",
};

const SIDE_INFO: Record<MarkType, string> = {
  X: "You move first",
  O: "The computer moves first",
};

type SetupError = { code: string; message: string };

function optionClasses(selected: boolean): string {
  return `flex w-full items-start gap-3 rounded-lg border px-4 py-3.5 text-left transition-colors ${
    selected ? "border-ink bg-surface" : "border-line hover:border-line-strong hover:bg-surface"
  }`;
}

function Radio({ selected }: { selected: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={`mt-0.5 grid size-4 shrink-0 place-items-center rounded-full border ${
        selected ? "border-ink" : "border-line-strong"
      }`}
    >
      {selected && <span className="size-2 rounded-full bg-ink" />}
    </span>
  );
}

/** Difficulty and side picker for a game against the computer (REQ-AI-1, REQ-AI-6). */
export function AiGameSetup() {
  const router = useRouter();
  const [difficulty, setDifficulty] = useState<Difficulty>("medium");
  const [playAs, setPlayAs] = useState<MarkType>("X");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<SetupError | null>(null);

  // Next.js keeps this page's state when the player leaves for the game, so clear "Starting…"
  // when the page is hidden. Otherwise the button is still disabled when they come back.
  useLayoutEffect(() => {
    return () => setPending(false);
  }, []);

  async function startGame() {
    setError(null);
    setPending(true);
    try {
      const game = await apiFetch<GameState>("/games", {
        method: "POST",
        body: JSON.stringify({ mode: "ai", aiDifficulty: difficulty, playAs }),
      });
      router.push(`/game/${encodeURIComponent(game.id)}`);
    } catch (err) {
      setError(
        err instanceof ApiClientError
          ? { code: err.code, message: err.message }
          : { code: "INTERNAL_ERROR", message: "Could not start the game. Please try again." },
      );
      setPending(false);
    }
  }

  return (
    <div className="max-w-3xl space-y-8">
      <section aria-labelledby="difficulty-heading" className="space-y-3">
        <h2 id="difficulty-heading" className="text-sm font-semibold">
          Difficulty
        </h2>
        <div
          className="grid gap-2 sm:grid-cols-3"
          role="radiogroup"
          aria-labelledby="difficulty-heading"
        >
          {DIFFICULTIES.map((d) => (
            <button
              key={d}
              type="button"
              role="radio"
              aria-checked={difficulty === d}
              onClick={() => setDifficulty(d)}
              className={optionClasses(difficulty === d)}
            >
              <Radio selected={difficulty === d} />
              <span>
                <span className="block font-medium capitalize">{d}</span>
                <span className="mt-0.5 block text-sm text-muted">{DIFFICULTY_INFO[d]}</span>
              </span>
            </button>
          ))}
        </div>
      </section>

      <section aria-labelledby="side-heading" className="space-y-3">
        <h2 id="side-heading" className="text-sm font-semibold">
          You play
        </h2>
        <div
          className="grid grid-cols-2 gap-2 sm:max-w-md"
          role="radiogroup"
          aria-labelledby="side-heading"
        >
          {(["X", "O"] as const).map((mark) => (
            <button
              key={mark}
              type="button"
              role="radio"
              aria-checked={playAs === mark}
              onClick={() => setPlayAs(mark)}
              className={optionClasses(playAs === mark)}
            >
              <Mark mark={mark} animate={false} className="size-6 shrink-0" />
              <span>
                <span className="block font-medium">{mark}</span>
                <span className="mt-0.5 block text-sm text-muted">{SIDE_INFO[mark]}</span>
              </span>
            </button>
          ))}
        </div>
      </section>

      <div className="flex flex-col gap-3 border-t border-line pt-6 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-[15px] text-muted">
          <span className="font-medium text-ink capitalize">{difficulty}</span> computer · you play{" "}
          {playAs}
        </p>
        <Button type="button" onClick={startGame} disabled={pending} className="sm:px-8">
          {pending ? "Starting…" : "Start game"}
        </Button>
      </div>

      {error && (
        <Notice tone="error">
          {error.code === "UNAUTHORIZED" ? (
            <>
              Log in or play as a guest first.{" "}
              <Link href="/login" className="font-medium underline underline-offset-2">
                Go to login
              </Link>
            </>
          ) : (
            error.message
          )}
        </Notice>
      )}
    </div>
  );
}
