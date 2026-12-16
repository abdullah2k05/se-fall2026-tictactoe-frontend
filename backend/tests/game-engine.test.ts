import { describe, expect, it } from "vitest";
import {
  applyMove,
  checkMove,
  createEmptyBoard,
  emptyCells,
  getNextMark,
  getWinner,
  isBoardFull,
  isDraw,
  isValidMove,
  nextStartingMark,
  otherMark,
  startingMark,
  type Board,
} from "@/lib/game/engine";

const board = (s: string): Board => s.split("").map((c) => (c === "X" || c === "O" ? c : null));

describe("game engine", () => {
  it("creates an empty 3x3 board", () => {
    expect(createEmptyBoard()).toEqual(Array(9).fill(null));
  });

  it("detects a row win with the winning line", () => {
    expect(getWinner(board("XXXOO----"))).toEqual({ winner: "X", line: [0, 1, 2] });
  });

  it("detects a diagonal win", () => {
    expect(getWinner(board("O-X-OX--O"))?.winner).toBe("O");
  });

  it("returns null when nobody has won", () => {
    expect(getWinner(board("XO-------"))).toBeNull();
  });

  it("detects a draw on a full board with no winner", () => {
    const full = board("XOXXOOOXX");
    expect(isBoardFull(full)).toBe(true);
    expect(isDraw(full)).toBe(true);
  });
});

describe("moves", () => {
  it("accepts a move on an empty cell", () => {
    expect(isValidMove(createEmptyBoard(), 4)).toBe(true);
  });

  it("rejects occupied cells, out-of-range cells and finished games", () => {
    expect(isValidMove(board("X--------"), 0)).toBe(false);
    expect(isValidMove(createEmptyBoard(), 9)).toBe(false);
    expect(isValidMove(createEmptyBoard(), 1.5)).toBe(false);
    expect(isValidMove(board("XXXOO----"), 8)).toBe(false);
  });

  it("applies a move without mutating the original board", () => {
    const empty = createEmptyBoard();
    const next = applyMove(empty, 0, "X");
    expect(next[0]).toBe("X");
    expect(empty[0]).toBeNull();
  });

  it("switches marks", () => {
    expect(otherMark("X")).toBe("O");
    expect(otherMark("O")).toBe("X");
  });
});

describe("turn and move checks (REQ-GAME-7)", () => {
  it("X moves first, then the marks alternate", () => {
    expect(getNextMark(createEmptyBoard())).toBe("X");
    expect(getNextMark(board("X--------"))).toBe("O");
    expect(getNextMark(board("XO-------"))).toBe("X");
  });

  it("accepts a move on an empty cell by the player whose turn it is", () => {
    expect(checkMove(createEmptyBoard(), 4, "X")).toEqual({ ok: true });
  });

  it("rejects a move when it is not the player's turn", () => {
    expect(checkMove(createEmptyBoard(), 4, "O")).toEqual({ ok: false, reason: "NOT_YOUR_TURN" });
  });

  it("rejects an occupied cell, an unknown cell and a finished game", () => {
    expect(checkMove(board("X--------"), 0, "O")).toEqual({ ok: false, reason: "CELL_TAKEN" });
    expect(checkMove(createEmptyBoard(), 9, "X")).toEqual({ ok: false, reason: "OUT_OF_RANGE" });
    expect(checkMove(board("XXXOO----"), 8, "O")).toEqual({ ok: false, reason: "GAME_OVER" });
  });

  it("lists the empty cells", () => {
    expect(emptyCells(board("XO-X-----"))).toEqual([2, 4, 5, 6, 7, 8]);
  });

  it("lets the chosen starter open and then alternates", () => {
    expect(getNextMark(createEmptyBoard(), "O")).toBe("O");
    expect(getNextMark(board("O--------"), "O")).toBe("X");
    expect(checkMove(createEmptyBoard(), 4, "O", "O")).toEqual({ ok: true });
    expect(checkMove(createEmptyBoard(), 4, "X", "O")).toEqual({
      ok: false,
      reason: "NOT_YOUR_TURN",
    });
  });
});

describe("starting mark", () => {
  it("defaults to X for games with no recorded starter", () => {
    expect(startingMark()).toBe("X");
    expect(startingMark({ turn: "O" })).toBe("O");
    expect(startingMark({ moves: [{ mark: "O" }], turn: "X" })).toBe("O");
    expect(startingMark({ startMark: "X", moves: [{ mark: "O" }] })).toBe("X");
  });

  it("gives the other mark the first move in the next game", () => {
    expect(nextStartingMark({ startMark: "X" })).toBe("O");
    expect(nextStartingMark({ startMark: "O" })).toBe("X");
    expect(nextStartingMark(null)).toBe("O");
  });
});
