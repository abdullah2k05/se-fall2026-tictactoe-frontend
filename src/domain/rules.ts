import {
  type Board,
  type BoardSize,
  type Move,
  type Position,
  type Session,
  type Symbol,
  type WinningLine,
  opponentOf,
} from './types';

function buildLines(boardSize: BoardSize): number[][] {
  const lines: number[][] = [];
  for (let row = 0; row < boardSize; row += 1) {
    lines.push(Array.from({ length: boardSize }, (_, col) => toIndex(row, col, boardSize)));
  }
  for (let col = 0; col < boardSize; col += 1) {
    lines.push(Array.from({ length: boardSize }, (_, row) => toIndex(row, col, boardSize)));
  }
  lines.push(Array.from({ length: boardSize }, (_, i) => toIndex(i, i, boardSize)));
  lines.push(Array.from({ length: boardSize }, (_, i) => toIndex(i, boardSize - 1 - i, boardSize)));
  return lines;
}

const CACHED_LINES: Record<BoardSize, number[][]> = {
  3: buildLines(3),
  4: buildLines(4),
};

/** Returns the total number of cells on a square board of the given size. */
export function cellCount(boardSize: BoardSize): number {
  return boardSize * boardSize;
}

/** Converts a `(row, col)` coordinate to a flat 0-based board index. */
export function toIndex(row: number, col: number, boardSize: BoardSize): number {
  return row * boardSize + col;
}

/** Converts a flat 0-based board index to a `(row, col)` coordinate. */
export function toPosition(index: number, boardSize: BoardSize): Position {
  return { row: Math.floor(index / boardSize), col: index % boardSize };
}

/** Creates an empty board filled with `null` cells. */
export function createBoard(boardSize: BoardSize): Board {
  return Array.from({ length: cellCount(boardSize) }, () => null);
}

/** Checks whether `(row, col)` lies within the board bounds. */
export function isInside(row: number, col: number, boardSize: BoardSize): boolean {
  return row >= 0 && row < boardSize && col >= 0 && col < boardSize;
}

/** Checks whether `index` is an integer within `[0, cellCount(boardSize))`. */
export function isValidCellIndex(index: number, boardSize: BoardSize): boolean {
  return Number.isInteger(index) && index >= 0 && index < cellCount(boardSize);
}

/** Returns true when every cell on the board is occupied. */
export function isBoardFull(board: Board): boolean {
  return board.every((cell) => cell !== null);
}

/** Returns the indices of all unoccupied cells on the board. */
export function emptyIndices(board: Board): number[] {
  const result: number[] = [];
  board.forEach((cell, index) => {
    if (cell === null) result.push(index);
  });
  return result;
}

/** Returns all winning lines (rows, columns, and diagonals) for `boardSize`. */
export function allLines(boardSize: BoardSize): number[][] {
  return CACHED_LINES[boardSize];
}

function matchWinningLine(
  board: Board,
  lines: readonly (readonly number[])[],
  symbol: Symbol,
): WinningLine | null {
  for (const line of lines) {
    if (line.every((index) => board[index] === symbol)) {
      return { indices: line, symbol };
    }
  }
  return null;
}

/** Finds a completed winning line for `symbol`, or `null` if none exists. */
export function findWinningLine(board: Board, boardSize: BoardSize, symbol: Symbol): WinningLine | null {
  return matchWinningLine(board, allLines(boardSize), symbol);
}

export interface Evaluation {
  status: 'ACTIVE' | 'WON' | 'DRAW';
  winner: Symbol | null;
  winningLine: WinningLine | null;
}

/** Evaluates whether the board is won by `lastSymbol`, drawn, or still active. */
export function evaluateBoard(board: Board, boardSize: BoardSize, lastSymbol: Symbol): Evaluation {
  const winningLine = findWinningLine(board, boardSize, lastSymbol);
  if (winningLine) {
    return { status: 'WON', winner: lastSymbol, winningLine };
  }
  if (isBoardFull(board)) {
    return { status: 'DRAW', winner: null, winningLine: null };
  }
  return { status: 'ACTIVE', winner: null, winningLine: null };
}

/** Checks whether placing a mark at `index` is legal in the current session. */
export function isLegalMove(session: Session, index: number): boolean {
  if (session.status !== 'ACTIVE') return false;
  if (!isValidCellIndex(index, session.boardSize)) return false;
  return session.board[index] === null;
}

/** Returns a new board with `symbol` placed at `index` without mutating the input. */
export function placeSymbol(board: Board, index: number, symbol: Symbol): Board {
  const next = board.slice();
  next[index] = symbol;
  return next;
}

/** Constructs a `Move` record from a board index and symbol. */
export function buildMove(boardSize: BoardSize, index: number, symbol: Symbol): Move {
  const { row, col } = toPosition(index, boardSize);
  return { index, row, col, symbol };
}

/** Validates bounds and occupancy, then returns a new board with `symbol` placed. */
export function applyMoveToBoard(board: Board, boardSize: BoardSize, index: number, symbol: Symbol): Board {
  if (!isValidCellIndex(index, boardSize)) {
    throw new Error(`Move index ${index} is outside the board`);
  }
  if (board[index] !== null) {
    throw new Error(`Cell ${index} is already occupied`);
  }
  return placeSymbol(board, index, symbol);
}

/** Finds a winning line for `symbol` that passes through `index`. */
export function winningLineThrough(
  board: Board,
  boardSize: BoardSize,
  index: number,
  symbol: Symbol,
): WinningLine | null {
  const candidateLines = allLines(boardSize).filter((line) => line.includes(index));
  return matchWinningLine(board, candidateLines, symbol);
}

/** Returns the opposing player's symbol. */
export function nextActiveSymbol(symbol: Symbol): Symbol {
  return opponentOf(symbol);
}
