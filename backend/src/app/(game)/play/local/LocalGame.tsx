"use client";

import { useState } from "react";
import { Board } from "@/components/game/Board";
import { Mark } from "@/components/game/Mark";
import { Button } from "@/components/ui/Button";
import { inputClass } from "@/components/ui/Field";
import {
  applyMove,
  createEmptyBoard,
  getWinner,
  isDraw,
  isValidMove,
  otherMark,
  type Mark as MarkType,
} from "@/lib/game/engine";

/**
 * Same-screen game (REQ-GAME-16..19). Runs entirely in the browser and is never
 * saved, so it cannot affect levels or the leaderboard (REQ-GAME-20).
 */
export function LocalGame() {
  const [names, setNames] = useState({ X: "Player 1", O: "Player 2" });
  const [board, setBoard] = useState(createEmptyBoard);
  const [turn, setTurn] = useState<MarkType>("X");
  const [starter, setStarter] = useState<MarkType>("X");
  const [score, setScore] = useState({ X: 0, O: 0, draw: 0 });

  const win = getWinner(board);
  const draw = isDraw(board);

  function play(cell: number) {
    if (!isValidMove(board, cell)) return;
    const next = applyMove(board, cell, turn);
    setBoard(next);
    const result = getWinner(next);
    if (result) setScore((s) => ({ ...s, [result.winner]: s[result.winner] + 1 }));
    else if (isDraw(next)) setScore((s) => ({ ...s, draw: s.draw + 1 }));
    else setTurn(otherMark(turn));
  }

  function nextRound() {
    // Players swap who starts each round.
    const nextStarter = otherMark(starter);
    setStarter(nextStarter);
    setTurn(nextStarter);
    setBoard(createEmptyBoard());
  }

  const nameOf = (mark: MarkType) => names[mark].trim() || `Player ${mark}`;
  const status = win ? `${nameOf(win.winner)} wins` : draw ? "Draw" : `${nameOf(turn)} to move`;

  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_18rem] lg:gap-12">
      <div className="min-w-0 space-y-5">
        <div className="grid grid-cols-[1fr_auto_1fr] items-center border-y border-line py-3 text-center">
          <div className="min-w-0">
            <p className="truncate text-sm text-muted">{nameOf("X")}</p>
            <p className="font-mono text-2xl font-semibold tabular-nums">{score.X}</p>
          </div>
          <div className="px-4">
            <p className="text-sm text-muted">draws</p>
            <p className="font-mono text-2xl font-semibold tabular-nums">{score.draw}</p>
          </div>
          <div className="min-w-0">
            <p className="truncate text-sm text-muted">{nameOf("O")}</p>
            <p className="font-mono text-2xl font-semibold tabular-nums">{score.O}</p>
          </div>
        </div>

        <p className="flex items-center gap-2 text-lg font-semibold" aria-live="polite">
          {!win && !draw && <Mark mark={turn} animate={false} className="size-5" />}
          {status}
        </p>

        <div className="py-2">
          <Board
            board={board}
            onCellClick={play}
            winningLine={win?.line}
            disabled={!!win || draw}
          />
        </div>

        {(win || draw) && (
          <Button onClick={nextRound} className="w-full sm:w-auto">
            Next round
          </Button>
        )}
      </div>

      <aside className="space-y-4">
        <h2 className="text-sm font-semibold">Names</h2>
        {(["X", "O"] as const).map((mark) => (
          <label key={mark} className="flex items-center gap-3">
            <Mark mark={mark} animate={false} className="size-5 shrink-0" />
            <span className="sr-only">Player {mark}</span>
            <input
              value={names[mark]}
              maxLength={20}
              onChange={(e) => setNames((n) => ({ ...n, [mark]: e.target.value }))}
              className={inputClass}
            />
          </label>
        ))}
        <p className="text-[13px] text-muted">The starting player swaps every round.</p>
      </aside>
    </div>
  );
}
