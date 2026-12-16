import { describe, expect, it } from "vitest";
import { ApiError } from "@/lib/api/errors";
import type { Board } from "@/lib/game/engine";
import { MOVE_MESSAGES, decideMove, seatOf, type MoveGame } from "@/lib/games/moves";

const now = new Date("2026-12-01T10:00:00Z");
const alice = "u-alice";
const bob = "u-bob";

function board(text: string): Board {
  return [...text].map((c) => (c === "X" || c === "O" ? c : null)) as Board;
}

function onlineGame(cells = ".........", overrides: Partial<MoveGame> = {}): MoveGame {
  return {
    mode: "online",
    status: "in_progress",
    playerX: alice,
    playerO: bob,
    board: board(cells),
    moves: [],
    version: [...cells].filter((c) => c === "X" || c === "O").length,
    ...overrides,
  };
}

function rejection(fn: () => unknown): ApiError {
  try {
    fn();
  } catch (error) {
    if (error instanceof ApiError) return error;
    throw error;
  }
  throw new Error("expected an ApiError");
}

describe("seatOf", () => {
  it("finds the player's mark and returns null for spectators", () => {
    const game = onlineGame();
    expect(seatOf(game, alice)).toBe("X");
    expect(seatOf(game, bob)).toBe("O");
    expect(seatOf(game, "someone-else")).toBeNull();
  });
});

describe("decideMove: wins and draws", () => {
  it.each([
    ["the top row", "XX.OO....", 2, [0, 1, 2]],
    ["the middle row", "OO.XX.O.X", 5, [3, 4, 5]],
    ["the left column", "XO.XO....", 6, [0, 3, 6]],
    ["the right column", "OOX..X...", 8, [2, 5, 8]],
    ["the main diagonal", "XO..XO...", 8, [0, 4, 8]],
    ["the other diagonal", "OOX.X....", 6, [2, 4, 6]],
  ] as const)("X wins on %s", (_name, cells, cell, line) => {
    const update = decideMove(onlineGame(cells), alice, cell, undefined, { now });
    expect(update).toMatchObject({
      status: "finished",
      result: "X",
      winningLine: line,
      finishedReason: "line",
      finishedAt: now,
      turnDeadline: null,
    });
  });

  it("ends in a draw when the last cell fills the board without a line", () => {
    const update = decideMove(onlineGame("XOXXOOOX."), alice, 8, 8, { now });
    expect(update).toMatchObject({ status: "finished", result: "draw", finishedReason: "draw" });
  });

  it("passes the turn and adds one to the version for a normal move", () => {
    const update = decideMove(onlineGame("X........"), bob, 4, 1, { now });
    expect(update).toMatchObject({ status: "in_progress", turn: "X", version: 2 });
    expect(update.board[4]).toBe("O");
    expect(update.moves.at(-1)).toEqual({ cell: 4, mark: "O", at: now });
  });
});

describe("decideMove: rejections", () => {
  it("refuses spectators with FORBIDDEN", () => {
    expect(rejection(() => decideMove(onlineGame(), "stranger", 0, 0)).code).toBe("FORBIDDEN");
  });

  it("refuses a game that is still waiting for its second player", () => {
    const error = rejection(() =>
      decideMove(onlineGame(".........", { status: "waiting", playerO: null }), alice, 0, 0),
    );
    expect(error.code).toBe("CONFLICT");
  });

  it.each(["finished", "aborted"])("refuses a %s game as GAME_OVER", (status) => {
    const error = rejection(() => decideMove(onlineGame(".........", { status }), alice, 0, 0));
    expect(error.code).toBe("INVALID_MOVE");
    expect(error.details).toEqual({ reason: "GAME_OVER" });
  });

  it("refuses a stale version with CONFLICT", () => {
    const error = rejection(() => decideMove(onlineGame("X........"), bob, 4, 0));
    expect(error.code).toBe("CONFLICT");
  });

  it.each([
    ["CELL_TAKEN", "X........", bob, 0],
    ["NOT_YOUR_TURN", "X........", alice, 4],
    ["OUT_OF_RANGE", "X........", bob, 9],
    ["GAME_OVER", "XXXOO....", bob, 8],
  ] as const)("turns the engine's %s into INVALID_MOVE", (reason, cells, user, cell) => {
    const error = rejection(() => decideMove(onlineGame(cells), user, cell, undefined));
    expect(error.code).toBe("INVALID_MOVE");
    expect(error.message).toBe(MOVE_MESSAGES[reason]);
    expect(error.details).toEqual({ reason });
  });
});

describe("decideMove against the computer", () => {
  const aiGame = (cells: string, aiDifficulty = "hard") =>
    onlineGame(cells, { mode: "ai", playerO: null, aiDifficulty });

  it("includes the computer's reply in the same update", () => {
    const update = decideMove(aiGame("........."), alice, 0, 0, { now });
    expect(update.version).toBe(2);
    expect(update.turn).toBe("X");
    expect(update.board.filter((c) => c === "O")).toHaveLength(1);
    expect(update.moves.map((m) => m.mark)).toEqual(["X", "O"]);
  });

  it("does not let the computer move after the player has won", () => {
    const update = decideMove(aiGame("XX.OO....", "easy"), alice, 2, 4, { now });
    expect(update).toMatchObject({ result: "X", version: 5 });
    expect(update.board.filter((c) => c === "O")).toHaveLength(2);
  });

  it("lets the computer win in its reply", () => {
    // X plays a harmless corner; O (hard) completes the middle row.
    const update = decideMove(aiGame("X..OO.X.."), alice, 8, 4, { now });
    expect(update).toMatchObject({ status: "finished", result: "O", finishedReason: "line" });
  });
});
