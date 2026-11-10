import { describe, expect, it } from 'vitest';
import {
  allLines,
  applyMoveToBoard,
  buildMove,
  cellCount,
  createBoard,
  emptyIndices,
  evaluateBoard,
  findWinningLine,
  isBoardFull,
  isInside,
  isLegalMove,
  nextActiveSymbol,
  placeSymbol,
  toIndex,
  toPosition,
  winningLineThrough,
} from '../domain/rules';
import type { Board, Cell, Session, Symbol } from '../domain/types';

function board(size: 3 | 4, marks: Record<number, Symbol>): Board {
  const result: Cell[] = createBoard(size).slice();
  for (const [index, symbol] of Object.entries(marks)) {
    result[Number(index)] = symbol;
  }
  return result;
}

function session(overrides: Partial<Session> = {}): Session {
  return {
    id: 's1',
    mode: 'friend',
    boardSize: 3,
    humanSymbol: 'X',
    aiSymbol: null,
    board: createBoard(3),
    activeSymbol: 'X',
    status: 'ACTIVE',
    moves: [],
    winningLine: null,
    winner: null,
    version: 0,
    startedAt: '2026-11-04T00:00:00.000Z',
    completedAt: null,
    resultRecorded: false,
    ...overrides,
  };
}

describe('board helpers', () => {
  it('creates boards with the right number of empty cells', () => {
    expect(cellCount(3)).toBe(9);
    expect(cellCount(4)).toBe(16);
    expect(createBoard(3)).toHaveLength(9);
    expect(createBoard(4).every((cell) => cell === null)).toBe(true);
  });

  it('converts between indices and positions', () => {
    expect(toIndex(1, 2, 3)).toBe(5);
    expect(toPosition(5, 3)).toEqual({ row: 1, col: 2 });
    expect(toPosition(15, 4)).toEqual({ row: 3, col: 3 });
  });

  it('checks bounds', () => {
    expect(isInside(0, 0, 3)).toBe(true);
    expect(isInside(2, 2, 3)).toBe(true);
    expect(isInside(3, 0, 3)).toBe(false);
    expect(isInside(-1, 0, 3)).toBe(false);
  });

  it('detects full boards and lists empty cells', () => {
    const empty = createBoard(3);
    expect(isBoardFull(empty)).toBe(false);
    expect(emptyIndices(empty)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8]);
    const full = Array.from({ length: 9 }, () => 'X' as Symbol);
    expect(isBoardFull(full)).toBe(true);
    expect(emptyIndices(full)).toEqual([]);
  });

  it('generates rows, columns and both diagonals', () => {
    expect(allLines(3)).toHaveLength(8);
    expect(allLines(4)).toHaveLength(10);
    expect(allLines(3)).toContainEqual([0, 1, 2]);
    expect(allLines(3)).toContainEqual([0, 3, 6]);
    expect(allLines(3)).toContainEqual([0, 4, 8]);
    expect(allLines(3)).toContainEqual([2, 4, 6]);
  });

  it('places a symbol without mutating the original board', () => {
    const original = createBoard(3);
    const next = placeSymbol(original, 4, 'X');
    expect(next[4]).toBe('X');
    expect(original[4]).toBeNull();
  });

  it('builds a move with row and column', () => {
    expect(buildMove(4, 6, 'O')).toEqual({ index: 6, row: 1, col: 2, symbol: 'O' });
  });
});

describe('win detection', () => {
  it('detects every direction on 3x3', () => {
    expect(findWinningLine(board(3, { 0: 'X', 1: 'X', 2: 'X' }), 3, 'X')?.indices).toEqual([0, 1, 2]);
    expect(findWinningLine(board(3, { 0: 'X', 3: 'X', 6: 'X' }), 3, 'X')?.indices).toEqual([0, 3, 6]);
    expect(findWinningLine(board(3, { 0: 'X', 4: 'X', 8: 'X' }), 3, 'X')?.indices).toEqual([0, 4, 8]);
    expect(findWinningLine(board(3, { 2: 'X', 4: 'X', 6: 'X' }), 3, 'X')?.indices).toEqual([2, 4, 6]);
  });

  it('requires four in a row on 4x4', () => {
    expect(findWinningLine(board(4, { 0: 'O', 1: 'O', 2: 'O', 3: 'O' }), 4, 'O')).not.toBeNull();
    expect(findWinningLine(board(4, { 0: 'O', 1: 'O', 2: 'O' }), 4, 'O')).toBeNull();
    expect(findWinningLine(board(4, { 0: 'O', 5: 'O', 10: 'O', 15: 'O' }), 4, 'O')).not.toBeNull();
    expect(findWinningLine(board(4, { 3: 'O', 6: 'O', 9: 'O', 12: 'O' }), 4, 'O')).not.toBeNull();
  });

  it('ignores lines containing the other symbol', () => {
    expect(findWinningLine(board(3, { 0: 'X', 1: 'X', 2: 'O' }), 3, 'X')).toBeNull();
  });

  it('detects the winning line through the last move only', () => {
    const b = board(3, { 0: 'X', 1: 'X', 2: 'X', 3: 'O', 4: 'O' });
    expect(winningLineThrough(b, 3, 2, 'X')?.indices).toEqual([0, 1, 2]);
    expect(winningLineThrough(b, 3, 4, 'X')).toBeNull();
    expect(winningLineThrough(b, 3, 4, 'O')).toBeNull();
  });
});

describe('board evaluation', () => {
  it('declares a win with the winning line', () => {
    const evaluation = evaluateBoard(board(3, { 0: 'X', 1: 'X', 2: 'X' }), 3, 'X');
    expect(evaluation.status).toBe('WON');
    expect(evaluation.winner).toBe('X');
    expect(evaluation.winningLine?.indices).toEqual([0, 1, 2]);
  });

  it('declares a draw when the board is full without a winner', () => {
    const b: Board = ['X', 'O', 'X', 'X', 'O', 'O', 'O', 'X', 'X'];
    expect(evaluateBoard(b, 3, 'X')).toEqual({ status: 'DRAW', winner: null, winningLine: null });
  });

  it('keeps the game active while moves remain', () => {
    expect(evaluateBoard(createBoard(4), 4, 'X').status).toBe('ACTIVE');
  });

  it('gives a win precedence over a full board', () => {
    const b: Board = ['X', 'X', 'X', 'O', 'O', 'X', 'O', 'X', 'O'];
    expect(evaluateBoard(b, 3, 'X').status).toBe('WON');
  });
});

describe('move legality', () => {
  it('accepts an empty cell during an active game', () => {
    expect(isLegalMove(session(), 4)).toBe(true);
  });

  it('rejects occupied cells, out-of-range cells and finished games', () => {
    expect(isLegalMove(session({ board: board(3, { 4: 'X' }) }), 4)).toBe(false);
    expect(isLegalMove(session(), -1)).toBe(false);
    expect(isLegalMove(session(), 9)).toBe(false);
    expect(isLegalMove(session(), 1.5)).toBe(false);
    expect(isLegalMove(session({ status: 'WON' }), 0)).toBe(false);
    expect(isLegalMove(session({ status: 'DRAW' }), 0)).toBe(false);
  });

  it('applies moves immutably and rejects occupied cells', () => {
    const b = createBoard(3);
    expect(applyMoveToBoard(b, 3, 0, 'X')[0]).toBe('X');
    expect(b[0]).toBeNull();
    expect(() => applyMoveToBoard(b, 3, 9, 'X')).toThrow(/outside/);
    expect(() => applyMoveToBoard(placeSymbol(b, 0, 'X'), 3, 0, 'O')).toThrow(/occupied/);
  });

  it('alternates symbols', () => {
    expect(nextActiveSymbol('X')).toBe('O');
    expect(nextActiveSymbol('O')).toBe('X');
  });
});
