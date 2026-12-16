import {
  applyMove,
  checkMove,
  getWinner,
  isBoardFull,
  otherMark,
  startingMark,
  type Board,
  type Mark,
  type MoveCheck,
} from "@/lib/game/engine";
import type { FinishedReason, GameResult } from "./types";

/**
 * Pure turn logic shared by human moves and the computer's moves (REQ-GAME-6, 7, 9, 10, REQ-AI-3).
 * No database access here, so every rule is unit tested directly. The services load a game, ask
 * these functions what changes, and save the answer with one atomic update.
 */

/** Time a player has for one move: 30 seconds (REQ-GAME-12, D3). */
export const TURN_DURATION_MS = 30_000;

export type StoredMove = { cell: number; mark: Mark; at: Date };

/** The parts of a game that a move reads. */
export type TurnInput = {
  /** Mongoose stores the cells as strings; only "X", "O" and null ever occur. */
  board: readonly (string | null)[];
  moves?: readonly { cell: number; mark: string; at?: Date | null }[] | null;
  version?: number | null;
  startMark?: Mark | string | null;
};

/** The fields written to the game after one move. */
export type TurnUpdate = {
  board: Board;
  moves: StoredMove[];
  version: number;
  turn: Mark;
  startMark: Mark;
  status: "in_progress" | "finished";
  result: GameResult | null;
  winningLine: number[] | null;
  finishedReason: FinishedReason | null;
  finishedAt: Date | null;
  turnDeadline: Date | null;
};

export type TurnOutcome =
  | { ok: true; update: TurnUpdate }
  | { ok: false; reason: Extract<MoveCheck, { ok: false }>["reason"] };

export type TurnOptions = { now?: Date; turnMs?: number };

/**
 * Plays `cell` for `mark` if the engine allows it, and works out everything that follows: the next
 * turn, a win on a row, column or diagonal, a draw on a full board, and the next deadline.
 */
export function playCell(
  game: TurnInput,
  cell: number,
  mark: Mark,
  options: TurnOptions = {},
): TurnOutcome {
  const board = [...game.board] as Board;
  const startMark = startingMark(game);
  const check = checkMove(board, cell, mark, startMark);
  if (!check.ok) return check;

  const now = options.now ?? new Date();
  const next = applyMove(board, cell, mark);
  const win = getWinner(next);
  const draw = win === null && isBoardFull(next);
  const over = win !== null || draw;

  return {
    ok: true,
    update: {
      board: next,
      moves: [
        ...(game.moves ?? []).map((m) => ({ cell: m.cell, mark: m.mark as Mark, at: m.at ?? now })),
        { cell, mark, at: now },
      ],
      version: (game.version ?? 0) + 1,
      turn: otherMark(mark),
      startMark,
      status: over ? "finished" : "in_progress",
      result: win ? win.winner : draw ? "draw" : null,
      winningLine: win ? [...win.line] : null,
      finishedReason: win ? "line" : draw ? "draw" : null,
      finishedAt: over ? now : null,
      turnDeadline: over ? null : new Date(now.getTime() + (options.turnMs ?? TURN_DURATION_MS)),
    },
  };
}

/** The seat nobody sits in, in a game against the computer; null in online games. */
export function computerSeat(game: {
  mode?: string | null;
  playerX?: unknown;
  playerO?: unknown;
}): Mark | null {
  if (game.mode !== "ai") return null;
  if (!game.playerX) return "X";
  if (!game.playerO) return "O";
  return null;
}
