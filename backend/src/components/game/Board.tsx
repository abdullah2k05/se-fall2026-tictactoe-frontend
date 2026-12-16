"use client";

import type { CSSProperties } from "react";
import type { Board as BoardState, Mark as MarkType } from "@/lib/game/engine";
import { Mark } from "./Mark";

type Props = {
  board: BoardState;
  onCellClick?: (cell: number) => void;
  winningLine?: readonly number[];
  disabled?: boolean;
  /** A cell to point at, e.g. the suggested move from a hint. */
  highlight?: number | null;
  className?: string;
};

const ROW = ["top", "middle", "bottom"];
const COL = ["left", "center", "right"];

/** Centre of a cell in the 300x300 overlay used for the winning stroke. */
function centre(cell: number): [number, number] {
  return [(cell % 3) * 100 + 50, Math.floor(cell / 3) * 100 + 50];
}

/** The stroke through a winning line, drawn a little past the outer marks. */
function WinStroke({ line, mark }: { line: readonly number[]; mark: MarkType | null }) {
  const [x1, y1] = centre(line[0]);
  const [x2, y2] = centre(line[line.length - 1]);
  const dx = (x2 - x1) * 0.18;
  const dy = (y2 - y1) * 0.18;
  return (
    <svg
      viewBox="0 0 300 300"
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 h-full w-full ${mark === "O" ? "text-o" : "text-x"}`}
    >
      <line
        x1={x1 - dx}
        y1={y1 - dy}
        x2={x2 + dx}
        y2={y2 + dy}
        stroke="currentColor"
        strokeWidth={7}
        strokeLinecap="round"
        className="mark-stroke"
        style={{ "--len": 340, animationDelay: "120ms" } as CSSProperties}
      />
    </svg>
  );
}

/**
 * The 3x3 board drawn like on paper: only the four inner lines, no boxes. Purely presentational;
 * the game state lives in the parent.
 */
export function Board({
  board,
  onCellClick,
  winningLine = [],
  disabled,
  highlight = null,
  className = "",
}: Props) {
  const winner = winningLine.length ? (board[winningLine[0]] as MarkType | null) : null;
  return (
    <div className={`relative mx-auto aspect-square w-full max-w-[26rem] ${className}`}>
      <div className="grid h-full w-full grid-cols-3 grid-rows-3" role="grid" aria-label="Board">
        {board.map((cell, i) => {
          const playable = !disabled && cell === null;
          const col = i % 3;
          const row = Math.floor(i / 3);
          return (
            <button
              key={i}
              type="button"
              aria-label={`${ROW[row]} ${COL[col]}${cell ? `, ${cell}` : ", empty"}`}
              disabled={!playable}
              onClick={() => onCellClick?.(i)}
              className={[
                "group relative grid place-items-center border-line-strong outline-offset-[-4px]",
                col < 2 ? "border-r-2" : "",
                row < 2 ? "border-b-2" : "",
                playable ? "hover:bg-tint/70" : "cursor-default",
              ].join(" ")}
            >
              {cell ? (
                <Mark mark={cell as MarkType} className="h-[64%] w-[64%]" />
              ) : (
                highlight === i && (
                  <span className="size-3 rounded-full bg-ink/70 motion-safe:animate-pulse" />
                )
              )}
            </button>
          );
        })}
      </div>
      {winningLine.length === 3 && <WinStroke line={winningLine} mark={winner} />}
    </div>
  );
}
