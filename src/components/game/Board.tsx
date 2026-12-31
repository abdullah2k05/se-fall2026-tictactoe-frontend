import React from 'react';
import { toPosition } from '../../domain/rules';
import type { Board as BoardCells, BoardSize, Cell, WinningLine } from '../../domain/types';
import styles from './Board.module.css';

export interface BoardProps {
  board: BoardCells;
  boardSize: BoardSize;
  winningLine: WinningLine | null;
  /** Marks cells as unavailable. They stay focusable so a rejected press can still be explained. */
  locked: boolean;
  onCellSelect: (index: number) => void;
}

function cellLabel(cell: Cell, index: number, boardSize: BoardSize, winning: boolean): string {
  const { row, col } = toPosition(index, boardSize);
  return `Row ${row + 1}, column ${col + 1}, ${cell ?? 'empty'}${winning ? ', winning line' : ''}`;
}

function strikeCoordinates(winningLine: WinningLine, boardSize: BoardSize) {
  const first = toPosition(winningLine.indices[0], boardSize);
  const last = toPosition(winningLine.indices[winningLine.indices.length - 1], boardSize);
  const toPercent = (pos: number) => ((pos + 0.5) / boardSize) * 100;
  return {
    x1: toPercent(first.col),
    y1: toPercent(first.row),
    x2: toPercent(last.col),
    y2: toPercent(last.row),
  };
}

/** Renders the board as native buttons. Every press is reported; the reducer decides legality. */
export function Board({ board, boardSize, winningLine, locked, onCellSelect }: BoardProps): React.ReactElement {
  const strike = winningLine && winningLine.indices.length >= 2 ? strikeCoordinates(winningLine, boardSize) : null;

  return (
    <div className={styles.boardWrapper}>
      <div
        className={`board-grid ${styles.grid}`}
        style={{ gridTemplateColumns: `repeat(${boardSize}, minmax(0, 1fr))` }}
        role="group"
        aria-label={`${boardSize} by ${boardSize} game board`}
      >
        {board.map((cell, index) => {
          const winning = winningLine?.indices.includes(index) ?? false;
          return (
            <button
              key={index}
              type="button"
              className={`board-cell ${styles.cell}`}
              data-symbol={cell ?? undefined}
              data-winning={winning || undefined}
              aria-label={cellLabel(cell, index, boardSize, winning)}
              aria-disabled={locked || cell !== null}
              onClick={() => onCellSelect(index)}
            >
              {cell}
            </button>
          );
        })}
      </div>

      {strike && (
        <svg
          className={styles.strikeOverlay}
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          aria-hidden="true"
          data-testid="winning-strike"
        >
          <line
            x1={strike.x1}
            y1={strike.y1}
            x2={strike.x2}
            y2={strike.y2}
            stroke="#ffffff"
            strokeWidth="4.5"
            strokeLinecap="round"
          />
        </svg>
      )}
    </div>
  );
}
