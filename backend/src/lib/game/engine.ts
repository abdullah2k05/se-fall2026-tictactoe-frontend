/**
 * Pure Tic Tac Toe rules. No database or HTTP code here, so it can be unit
 * tested directly and shared by human games, AI games and tournaments.
 *
 * Board cells are indexed 0..8, row by row:
 *   0 | 1 | 2
 *   3 | 4 | 5
 *   6 | 7 | 8
 */
export type Mark = "X" | "O";
export type Cell = Mark | null;
export type Board = Cell[];

export const WIN_LINES: readonly (readonly [number, number, number])[] = [
  [0, 1, 2],
  [3, 4, 5],
  [6, 7, 8],
  [0, 3, 6],
  [1, 4, 7],
  [2, 5, 8],
  [0, 4, 8],
  [2, 4, 6],
];

export function createEmptyBoard(): Board {
  return Array<Cell>(9).fill(null);
}

/** Returns the winner and the winning line (REQ-GAME-9, REQ-GAME-10), or null. */
export function getWinner(board: Board): { winner: Mark; line: readonly number[] } | null {
  for (const line of WIN_LINES) {
    const [a, b, c] = line;
    const mark = board[a];
    if (mark && mark === board[b] && mark === board[c]) {
      return { winner: mark, line };
    }
  }
  return null;
}

export function isBoardFull(board: Board): boolean {
  return board.every((cell) => cell !== null);
}

export function isDraw(board: Board): boolean {
  return isBoardFull(board) && getWinner(board) === null;
}

export function isGameOver(board: Board): boolean {
  return getWinner(board) !== null || isBoardFull(board);
}

/** A move is valid if the cell exists, is empty and the game is not over (REQ-GAME-7). */
export function isValidMove(board: Board, cell: number): boolean {
  return (
    Number.isInteger(cell) && cell >= 0 && cell < 9 && board[cell] === null && !isGameOver(board)
  );
}

/** Returns a new board with the move applied. Caller must check `isValidMove` first. */
export function applyMove(board: Board, cell: number, mark: Mark): Board {
  const next = [...board];
  next[cell] = mark;
  return next;
}

export function otherMark(mark: Mark): Mark {
  return mark === "X" ? "O" : "X";
}

export type StartedGame = {
  startMark?: Mark | string | null;
  moves?: readonly { mark: string }[] | null;
  turn?: Mark | string | null;
};

export function startingMark(game: StartedGame | null = {}): Mark {
  if (!game) return "X";
  if (game.startMark === "X" || game.startMark === "O") return game.startMark;
  const first = game.moves?.[0]?.mark;
  if (first === "X" || first === "O") return first;
  return game.turn === "O" ? "O" : "X";
}

export function nextStartingMark(game: StartedGame | null = {}): Mark {
  return otherMark(startingMark(game));
}

/** Whoever the chosen starter is, the mark to move follows from the marks on the board. */
export function getNextMark(board: Board, starter: Mark = "X"): Mark {
  const x = board.filter((cell) => cell === "X").length;
  const o = board.filter((cell) => cell === "O").length;
  if (x === o) return starter;
  return x > o ? "O" : "X";
}

export type MoveCheck =
  | { ok: true }
  | { ok: false; reason: "GAME_OVER" | "OUT_OF_RANGE" | "CELL_TAKEN" | "NOT_YOUR_TURN" };

/**
 * Explains why a move is rejected (REQ-GAME-7): the game is over, the cell does not exist,
 * the cell is taken, or it is the other player's turn.
 */
export function checkMove(board: Board, cell: number, mark: Mark, starter: Mark = "X"): MoveCheck {
  if (isGameOver(board)) return { ok: false, reason: "GAME_OVER" };
  if (!Number.isInteger(cell) || cell < 0 || cell > 8) return { ok: false, reason: "OUT_OF_RANGE" };
  if (board[cell] !== null) return { ok: false, reason: "CELL_TAKEN" };
  if (getNextMark(board, starter) !== mark) return { ok: false, reason: "NOT_YOUR_TURN" };
  return { ok: true };
}

/** Indexes of all empty cells. */
export function emptyCells(board: Board): number[] {
  return board.flatMap((cell, index) => (cell === null ? [index] : []));
}
