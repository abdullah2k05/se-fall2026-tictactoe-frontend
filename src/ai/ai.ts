import { allLines, emptyIndices, findWinningLine, placeSymbol } from '../domain/rules';
import type { Board, BoardSize, Symbol } from '../domain/types';

export interface AiOptions {
  maxDepth?: number;
  timeBudgetMs?: number;
  now?: () => number;
}

const WIN_SCORE = 1_000_000;

function other(symbol: Symbol): Symbol {
  return symbol === 'X' ? 'O' : 'X';
}

function lineScore(board: Board, symbol: Symbol, boardSize: BoardSize): number {
  const opponent = other(symbol);
  let score = 0;
  for (const line of allLines(boardSize)) {
    let mine = 0;
    let theirs = 0;
    for (const index of line) {
      if (board[index] === symbol) mine += 1;
      else if (board[index] === opponent) theirs += 1;
    }
    if (mine > 0 && theirs > 0) continue;
    if (mine > 0) score += 10 ** mine;
    if (theirs > 0) score -= 10 ** theirs;
  }
  const center = (boardSize - 1) / 2;
  board.forEach((cell, index) => {
    if (cell !== symbol) return;
    const row = Math.floor(index / boardSize);
    const col = index % boardSize;
    score += Math.max(0, 3 - Math.abs(row - center) - Math.abs(col - center));
  });
  return score;
}

function orderedMoves(board: Board, boardSize: BoardSize): number[] {
  const center = (boardSize - 1) / 2;
  return emptyIndices(board).sort((a, b) => {
    const ar = Math.floor(a / boardSize);
    const ac = a % boardSize;
    const br = Math.floor(b / boardSize);
    const bc = b % boardSize;
    const ad = Math.abs(ar - center) + Math.abs(ac - center);
    const bd = Math.abs(br - center) + Math.abs(bc - center);
    return ad - bd || a - b;
  });
}

function minimax(
  board: Board,
  boardSize: BoardSize,
  aiSymbol: Symbol,
  turn: Symbol,
  depth: number,
  alpha: number,
  beta: number,
  deadline: number,
  now: () => number,
): number {
  if (findWinningLine(board, boardSize, aiSymbol)) return WIN_SCORE + depth;
  if (findWinningLine(board, boardSize, other(aiSymbol))) return -WIN_SCORE - depth;

  const moves = emptyIndices(board);
  if (moves.length === 0) return 0;
  if (depth === 0 || now() >= deadline) {
    return lineScore(board, aiSymbol, boardSize);
  }

  if (turn === aiSymbol) {
    let best = -Infinity;
    for (const index of orderedMoves(board, boardSize)) {
      const value = minimax(
        placeSymbol(board, index, turn),
        boardSize,
        aiSymbol,
        other(turn),
        depth - 1,
        alpha,
        beta,
        deadline,
        now,
      );
      best = Math.max(best, value);
      alpha = Math.max(alpha, best);
      if (beta <= alpha) break;
    }
    return best;
  }

  let best = Infinity;
  for (const index of orderedMoves(board, boardSize)) {
    const value = minimax(
      placeSymbol(board, index, turn),
      boardSize,
      aiSymbol,
      other(turn),
      depth - 1,
      alpha,
      beta,
      deadline,
      now,
    );
    best = Math.min(best, value);
    beta = Math.min(beta, best);
    if (beta <= alpha) break;
  }
  return best;
}

function searchBest(
  board: Board,
  boardSize: BoardSize,
  aiSymbol: Symbol,
  maxDepth: number,
  deadline: number,
  now: () => number,
): number {
  const moves = orderedMoves(board, boardSize);
  let bestMove = moves[0] ?? -1;
  let bestScore = -Infinity;
  let alpha = -Infinity;

  for (const index of moves) {
    const value = minimax(
      placeSymbol(board, index, aiSymbol),
      boardSize,
      aiSymbol,
      other(aiSymbol),
      maxDepth - 1,
      alpha,
      Infinity,
      deadline,
      now,
    );
    if (value > bestScore) {
      bestScore = value;
      bestMove = index;
    }
    alpha = Math.max(alpha, bestScore);
    if (now() >= deadline) break;
  }
  return bestMove;
}

export function computeMove(
  board: Board,
  symbol: Symbol,
  boardSize: BoardSize,
  options: AiOptions = {},
): number | null {
  const legal = emptyIndices(board);
  if (legal.length === 0) return null;
  if (legal.length === 1) return legal[0];

  const now = options.now ?? (() => Date.now());
  const timeBudgetMs = options.timeBudgetMs ?? (boardSize === 3 ? 500 : 1000);
  const deadline = now() + timeBudgetMs;
  const maxDepth = options.maxDepth ?? (boardSize === 3 ? legal.length : 4);

  try {
    for (const index of legal) {
      const next = placeSymbol(board, index, symbol);
      if (findWinningLine(next, boardSize, symbol)) return index;
    }
    const opponent = other(symbol);
    for (const index of legal) {
      const next = placeSymbol(board, index, opponent);
      if (findWinningLine(next, boardSize, opponent)) return index;
    }
    const move = searchBest(board, boardSize, symbol, maxDepth, deadline, now);
    return move >= 0 ? move : legal[0];
  } catch {
    return legal[0];
  }
}
