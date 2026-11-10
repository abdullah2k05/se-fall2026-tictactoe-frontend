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

export function cellCount(boardSize: BoardSize): number {
  return boardSize * boardSize;
}

export function toIndex(row: number, col: number, boardSize: BoardSize): number {
  return row * boardSize + col;
}

export function toPosition(index: number, boardSize: BoardSize): Position {
  return { row: Math.floor(index / boardSize), col: index % boardSize };
}

export function createBoard(boardSize: BoardSize): Board {
  return Array.from({ length: cellCount(boardSize) }, () => null);
}

export function isInside(row: number, col: number, boardSize: BoardSize): boolean {
  return row >= 0 && row < boardSize && col >= 0 && col < boardSize;
}

export function isBoardFull(board: Board): boolean {
  return board.every((cell) => cell !== null);
}

export function emptyIndices(board: Board): number[] {
  const result: number[] = [];
  board.forEach((cell, index) => {
    if (cell === null) result.push(index);
  });
  return result;
}

export function allLines(boardSize: BoardSize): number[][] {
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

export function findWinningLine(board: Board, boardSize: BoardSize, symbol: Symbol): WinningLine | null {
  for (const line of allLines(boardSize)) {
    if (line.every((index) => board[index] === symbol)) {
      return { indices: line, symbol };
    }
  }
  return null;
}

export interface Evaluation {
  status: 'ACTIVE' | 'WON' | 'DRAW';
  winner: Symbol | null;
  winningLine: WinningLine | null;
}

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

export function isLegalMove(session: Session, index: number): boolean {
  if (session.status !== 'ACTIVE') return false;
  if (!Number.isInteger(index) || index < 0 || index >= cellCount(session.boardSize)) return false;
  return session.board[index] === null;
}

export function placeSymbol(board: Board, index: number, symbol: Symbol): Board {
  const next = board.slice();
  next[index] = symbol;
  return next;
}

export function buildMove(boardSize: BoardSize, index: number, symbol: Symbol): Move {
  const { row, col } = toPosition(index, boardSize);
  return { index, row, col, symbol };
}

export function applyMoveToBoard(board: Board, boardSize: BoardSize, index: number, symbol: Symbol): Board {
  if (index < 0 || index >= cellCount(boardSize)) {
    throw new Error(`Move index ${index} is outside the board`);
  }
  if (board[index] !== null) {
    throw new Error(`Cell ${index} is already occupied`);
  }
  return placeSymbol(board, index, symbol);
}

export function winningLineThrough(board: Board, boardSize: BoardSize, index: number, symbol: Symbol): WinningLine | null {
  for (const line of allLines(boardSize)) {
    if (!line.includes(index)) continue;
    if (line.every((cellIndex) => board[cellIndex] === symbol)) {
      return { indices: line, symbol };
    }
  }
  return null;
}

export function nextActiveSymbol(symbol: Symbol): Symbol {
  return opponentOf(symbol);
}
