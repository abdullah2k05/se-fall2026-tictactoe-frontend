import {
  applyMove,
  checkMove,
  emptyCells,
  getNextMark,
  getWinner,
  isBoardFull,
  isGameOver,
  otherMark,
  type Board,
  type Mark,
} from "@/lib/game/engine";
import { ApiError } from "@/lib/api/errors";

/** Game AI difficulty levels (REQ-AI-1). */
export const DIFFICULTIES = ["easy", "medium", "hard"] as const;
export type Difficulty = (typeof DIFFICULTIES)[number];

/** A function that returns a number in [0, 1). Injected so tests can control the randomness. */
export type Rng = () => number;

/** On easy, a winning move is only taken half of the time (REQ-AI-4, D3 section 4). */
export const EASY_WIN_CHANCE = 0.5;

/** Medium prefers the centre, then the corners, then the edges. */
const PREFERENCE_TIERS: readonly (readonly number[])[] = [[4], [0, 2, 6, 8], [1, 3, 5, 7]];
const PREFERENCE_ORDER = PREFERENCE_TIERS.flat();

function pickRandom(cells: readonly number[], rng: Rng): number {
  return cells[Math.min(cells.length - 1, Math.floor(rng() * cells.length))];
}

/** A cell where `mark` would win immediately, or null. */
function findWinningMove(board: Board, mark: Mark): number | null {
  for (const cell of emptyCells(board)) {
    if (getWinner(applyMove(board, cell, mark))?.winner === mark) return cell;
  }
  return null;
}

/** Easy: a random empty cell. A winning move is taken only 50% of the time. */
function easyMove(board: Board, aiMark: Mark, rng: Rng): number {
  const cells = emptyCells(board);
  const win = findWinningMove(board, aiMark);
  if (win === null) return pickRandom(cells, rng);
  if (rng() < EASY_WIN_CHANCE) return win;
  const others = cells.filter((cell) => cell !== win);
  return others.length > 0 ? pickRandom(others, rng) : win;
}

/** Medium: win if possible, block the opponent's win, then centre, corners, edges. */
function mediumMove(board: Board, aiMark: Mark, rng: Rng): number {
  const win = findWinningMove(board, aiMark);
  if (win !== null) return win;
  const block = findWinningMove(board, otherMark(aiMark));
  if (block !== null) return block;
  for (const tier of PREFERENCE_TIERS) {
    const free = tier.filter((cell) => board[cell] === null);
    if (free.length > 0) return pickRandom(free, rng);
  }
  throw new ApiError("INVALID_MOVE", "The board has no empty cell.");
}

/**
 * Minimax with alpha-beta pruning. Scores are from the AI's point of view: a quicker win scores
 * higher and a slower loss scores higher, so the AI wins as fast as it can and delays defeat.
 */
function minimax(
  board: Board,
  toMove: Mark,
  aiMark: Mark,
  depth: number,
  alpha: number,
  beta: number,
): number {
  const result = getWinner(board);
  if (result) return result.winner === aiMark ? 10 - depth : depth - 10;
  if (isBoardFull(board)) return 0;

  const maximizing = toMove === aiMark;
  let best = maximizing ? -Infinity : Infinity;
  for (const cell of PREFERENCE_ORDER) {
    if (board[cell] !== null) continue;
    const score = minimax(
      applyMove(board, cell, toMove),
      otherMark(toMove),
      aiMark,
      depth + 1,
      alpha,
      beta,
    );
    if (maximizing) {
      best = Math.max(best, score);
      alpha = Math.max(alpha, best);
    } else {
      best = Math.min(best, score);
      beta = Math.min(beta, best);
    }
    if (beta <= alpha) break;
  }
  return best;
}

/** Hard: the best move by full game-tree search. It never loses (REQ-AI-5). */
function hardMove(board: Board, aiMark: Mark): number {
  let bestCell = -1;
  let bestScore = -Infinity;
  for (const cell of PREFERENCE_ORDER) {
    if (board[cell] !== null) continue;
    const score = minimax(
      applyMove(board, cell, aiMark),
      otherMark(aiMark),
      aiMark,
      1,
      -Infinity,
      Infinity,
    );
    if (score > bestScore) {
      bestScore = score;
      bestCell = cell;
    }
  }
  return bestCell;
}

/** Rejects boards on which `mark` cannot move, in the same way as a human move (REQ-AI-3). */
function assertCanMove(board: Board, mark: Mark, who: string, starter: Mark): void {
  if (isGameOver(board)) {
    throw new ApiError("INVALID_MOVE", "The game is already over.");
  }
  if (getNextMark(board, starter) !== mark) {
    throw new ApiError("INVALID_MOVE", `It is not ${who} turn.`);
  }
}

/**
 * Chooses the computer's next move (cell index 0..8) for the given board, mark and difficulty
 * (REQ-AI-1, REQ-AI-4, REQ-AI-5). The move is checked by the game engine exactly like a human
 * move (REQ-AI-3); if the chosen move were ever illegal, the medium-level move is used instead.
 */
export function chooseMove(
  board: Board,
  aiMark: Mark,
  difficulty: Difficulty,
  rng: Rng = Math.random,
  starter: Mark = "X",
): number {
  assertCanMove(board, aiMark, "the computer's", starter);

  const cell =
    difficulty === "easy"
      ? easyMove(board, aiMark, rng)
      : difficulty === "medium"
        ? mediumMove(board, aiMark, rng)
        : hardMove(board, aiMark);

  return checkMove(board, cell, aiMark, starter).ok ? cell : mediumMove(board, aiMark, rng);
}

/** The move the hard AI would play for `mark` (REQ-AI-7). */
export function getHint(board: Board, mark: Mark, starter: Mark = "X"): number {
  assertCanMove(board, mark, "your", starter);
  return hardMove(board, mark);
}
