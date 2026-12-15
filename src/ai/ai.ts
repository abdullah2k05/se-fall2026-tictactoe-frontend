import { allLines, emptyIndices, findWinningLine, placeSymbol, toPosition } from '../domain/rules';
import { type Board, type BoardSize, type Symbol, opponentOf } from '../domain/types';

export interface AiOptions {
  maxDepth?: number;
  timeBudgetMs?: number;
  now?: () => number;
}

const WIN_SCORE = 1_000_000;

function centerDistance(index: number, boardSize: BoardSize): number {
  const center = (boardSize - 1) / 2;
  const { row, col } = toPosition(index, boardSize);
  return Math.abs(row - center) + Math.abs(col - center);
}

function lineScore(board: Board, symbol: Symbol, boardSize: BoardSize): number {
  const opponent = opponentOf(symbol);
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

  board.forEach((cell, index) => {
    if (cell === symbol) {
      score += Math.max(0, 3 - centerDistance(index, boardSize));
    }
  });

  return score;
}

function orderedMoves(board: Board, boardSize: BoardSize): number[] {
  return emptyIndices(board).sort(
    (a, b) => centerDistance(a, boardSize) - centerDistance(b, boardSize) || a - b,
  );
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
  if (findWinningLine(board, boardSize, opponentOf(aiSymbol))) return -WIN_SCORE - depth;

  const moves = emptyIndices(board);
  if (moves.length === 0) return 0;
  if (depth === 0 || now() >= deadline) {
    return lineScore(board, aiSymbol, boardSize);
  }

  const isMaximizing = turn === aiSymbol;
  let best = isMaximizing ? -Infinity : Infinity;

  for (const index of orderedMoves(board, boardSize)) {
    const value = minimax(
      placeSymbol(board, index, turn),
      boardSize,
      aiSymbol,
      opponentOf(turn),
      depth - 1,
      alpha,
      beta,
      deadline,
      now,
    );
    if (isMaximizing) {
      best = Math.max(best, value);
      alpha = Math.max(alpha, best);
    } else {
      best = Math.min(best, value);
      beta = Math.min(beta, best);
    }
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
      opponentOf(aiSymbol),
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

function findImmediateWinningMove(
  board: Board,
  boardSize: BoardSize,
  targetSymbol: Symbol,
  legal: readonly number[],
): number | null {
  for (const index of legal) {
    const next = placeSymbol(board, index, targetSymbol);
    if (findWinningLine(next, boardSize, targetSymbol)) return index;
  }
  return null;
}

/** Computes the next AI move using minimax (3x3) or depth-limited search (4x4). */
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
    const winningMove = findImmediateWinningMove(board, boardSize, symbol, legal);
    if (winningMove !== null) return winningMove;

    const blockingMove = findImmediateWinningMove(board, boardSize, opponentOf(symbol), legal);
    if (blockingMove !== null) return blockingMove;

    const move = searchBest(board, boardSize, symbol, maxDepth, deadline, now);
    return move >= 0 ? move : legal[0];
  } catch {
    return legal[0];
  }
}
