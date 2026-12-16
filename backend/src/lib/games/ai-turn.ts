import { chooseMove, type Difficulty, type Rng } from "@/lib/ai";
import { getNextMark, isGameOver, startingMark, type Board } from "@/lib/game/engine";
import { computerSeat, playCell, type TurnInput, type TurnOptions, type TurnUpdate } from "./turn";

/**
 * The computer's turn inside a stored game (REQ-GAME-2, REQ-AI-2, REQ-AI-3). The move is chosen by
 * the Game AI and then goes through exactly the same rules as a human move (`playCell`).
 */
export type ComputerGame = TurnInput & {
  mode?: string | null;
  status?: string | null;
  playerX?: unknown;
  playerO?: unknown;
  aiDifficulty?: Difficulty | string | null;
};

function difficultyOf(value: ComputerGame["aiDifficulty"]): Difficulty {
  return value === "easy" || value === "hard" ? value : "medium";
}

/**
 * Pure: the update for the computer's move, or null when it is not the computer's turn (online game,
 * game not running, game over, or the human is to move).
 */
export function computerMoveUpdate(
  game: ComputerGame,
  options: TurnOptions & { rng?: Rng } = {},
): TurnUpdate | null {
  const mark = computerSeat(game);
  if (!mark || game.status !== "in_progress") return null;

  const board = [...game.board] as Board;
  const startMark = startingMark(game);
  if (isGameOver(board) || getNextMark(board, startMark) !== mark) return null;

  const cell = chooseMove(board, mark, difficultyOf(game.aiDifficulty), options.rng, startMark);
  const outcome = playCell(game, cell, mark, options);
  // chooseMove only returns legal cells; this guard keeps a bad move from ever being stored.
  return outcome.ok ? outcome.update : null;
}

type Settable = { set?: (values: Record<string, unknown>) => unknown };

/**
 * Lets the computer move in `game` if it is the computer's turn. Changes the game in memory only;
 * the caller saves it. Returns true when a move was made.
 */
export function applyComputerMove(
  game: ComputerGame & Settable,
  options: TurnOptions & { rng?: Rng } = {},
): boolean {
  const update = computerMoveUpdate(game, options);
  if (!update) return false;
  if (typeof game.set === "function") game.set(update);
  else Object.assign(game, update);
  return true;
}
