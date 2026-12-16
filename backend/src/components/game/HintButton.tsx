"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/Button";
import { apiFetch, ApiClientError } from "@/lib/api/client";
import type { Board, Mark } from "@/lib/game/engine";

/** Hints a player may ask for in one game (REQ-AI-7). */
export const MAX_HINTS = 3;
/** How long a hint stays on screen. */
export const HINT_VISIBLE_MS = 4000;

const CELL_NAMES = [
  "top left",
  "top middle",
  "top right",
  "middle left",
  "center",
  "middle right",
  "bottom left",
  "bottom middle",
  "bottom right",
] as const;

/** Plain-English name of a board cell (0..8, row by row), e.g. 2 is "top right". */
export function cellName(cell: number): string {
  return CELL_NAMES[cell] ?? `cell ${cell + 1}`;
}

/** The text shown for a hint, e.g. "Try the top right square". */
export function hintMessage(cell: number): string {
  return `Try the ${cellName(cell)} square`;
}

type Props = {
  board: Board;
  mark: Mark;
  startMark?: Mark;
  disabled?: boolean;
  /** Receives the suggested cell while the hint is shown, then null, so the board can mark it. */
  onHint?: (cell: number | null) => void;
};

/** Asks the hard AI for the best move and shows it for a few seconds; 3 hints per game. */
export function HintButton({ board, mark, startMark, disabled, onHint }: Props) {
  const [used, setUsed] = useState(0);
  const [hint, setHint] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    if (!hint && !error) return;
    const timer = window.setTimeout(() => {
      setHint(null);
      setError(null);
      onHint?.(null);
    }, HINT_VISIBLE_MS);
    return () => window.clearTimeout(timer);
  }, [hint, error, onHint]);

  const left = MAX_HINTS - used;

  async function askForHint() {
    if (left <= 0 || disabled) return;
    setError(null);
    setPending(true);
    try {
      const { cell } = await apiFetch<{ cell: number }>("/ai/hint", {
        method: "POST",
        body: JSON.stringify({ board, mark, startMark }),
      });
      setUsed((n) => n + 1);
      setHint(hintMessage(cell));
      onHint?.(cell);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Could not get a hint right now.");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="space-y-2">
      <Button
        type="button"
        variant="secondary"
        size="sm"
        className="w-full"
        onClick={askForHint}
        disabled={disabled || pending || left <= 0}
      >
        {pending ? "Thinking…" : left > 0 ? `Hint (${left} left)` : "No hints left"}
      </Button>
      <p aria-live="polite" className="min-h-5 text-sm">
        {hint && <span className="font-medium">{hint}</span>}
        {error && <span className="text-bad">{error}</span>}
      </p>
    </div>
  );
}
