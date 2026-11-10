import { describe, expect, it } from 'vitest';
import { computeMove } from '../ai/ai';
import { createBoard } from '../domain/rules';
import type { Board, BoardSize, Symbol } from '../domain/types';

function board(size: BoardSize, marks: Record<number, Symbol>): Board {
  const result = createBoard(size).slice();
  for (const [index, symbol] of Object.entries(marks)) {
    result[Number(index)] = symbol;
  }
  return result;
}

describe('computeMove', () => {
  it('returns null when the board is full', () => {
    expect(computeMove(Array.from({ length: 9 }, () => 'X' as Symbol), 'O', 3)).toBeNull();
  });

  it('returns the only legal cell', () => {
    const full = Array.from({ length: 9 }, (_, i) => (i === 4 ? null : ('X' as Symbol)));
    expect(computeMove(full, 'O', 3)).toBe(4);
  });

  it('takes an immediate winning move', () => {
    const b = board(3, { 0: 'O', 1: 'O', 3: 'X', 4: 'X' });
    expect(computeMove(b, 'O', 3)).toBe(2);
  });

  it('blocks an immediate win by the opponent', () => {
    const b = board(3, { 0: 'X', 1: 'X', 4: 'O' });
    expect(computeMove(b, 'O', 3)).toBe(2);
  });

  it('returns a legal move for many 3x3 positions', () => {
    const b = board(3, { 0: 'X', 4: 'O', 8: 'X', 2: 'O' });
    const move = computeMove(b, 'O', 3);
    expect(move).not.toBeNull();
    expect(b[move as number]).toBeNull();
  });

  it('returns a legal move on 4x4 and respects the time budget', () => {
    const started = Date.now();
    const move = computeMove(createBoard(4), 'X', 4, { timeBudgetMs: 900 });
    const elapsed = Date.now() - started;
    expect(move).not.toBeNull();
    expect(createBoard(4)[move as number]).toBeNull();
    expect(elapsed).toBeLessThan(1500);
  });

  it('takes a 4x4 immediate win', () => {
    const b = board(4, { 0: 'O', 1: 'O', 2: 'O', 5: 'X', 10: 'X' });
    expect(computeMove(b, 'O', 4)).toBe(3);
  });

  it('is deterministic for the same board', () => {
    const b = board(4, { 0: 'X', 5: 'O', 6: 'X' });
    expect(computeMove(b, 'O', 4)).toBe(computeMove(b, 'O', 4));
  });

  it('produces a move that never overwrites an occupied cell', () => {
    const b = board(3, { 0: 'X', 1: 'O', 2: 'X', 3: 'O', 5: 'X', 6: 'X', 7: 'O' });
    const move = computeMove(b, 'O', 3) as number;
    expect(b[move]).toBeNull();
  });
});
