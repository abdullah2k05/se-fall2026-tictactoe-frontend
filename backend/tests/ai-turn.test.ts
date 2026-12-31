import { describe, expect, it } from "vitest";
import { createEmptyBoard, type Board, type Mark } from "@/lib/game/engine";
import { applyComputerMove, computerMoveUpdate, type ComputerGame } from "@/lib/games/ai-turn";
import { TURN_DURATION_MS, computerSeat, playCell } from "@/lib/games/turn";

const now = new Date("2026-12-01T10:00:00Z");

function board(text: string): Board {
  return [...text].map((c) => (c === "X" || c === "O" ? c : null)) as Board;
}

function aiGame(cells: string, overrides: Partial<ComputerGame> = {}): ComputerGame {
  return {
    mode: "ai",
    status: "in_progress",
    playerX: "human",
    playerO: undefined,
    aiDifficulty: "hard",
    board: board(cells),
    moves: [],
    version: [...cells].filter((c) => c === "X" || c === "O").length,
    ...overrides,
  };
}

describe("playCell", () => {
  it("places the mark, passes the turn and sets the next deadline", () => {
    const outcome = playCell({ board: createEmptyBoard(), moves: [], version: 0 }, 4, "X", { now });
    expect(outcome.ok).toBe(true);
    if (!outcome.ok) return;
    expect(outcome.update.board[4]).toBe("X");
    expect(outcome.update).toMatchObject({
      version: 1,
      turn: "O",
      status: "in_progress",
      result: null,
      finishedReason: null,
    });
    expect(outcome.update.moves).toEqual([{ cell: 4, mark: "X", at: now }]);
    expect(outcome.update.turnDeadline?.getTime()).toBe(now.getTime() + TURN_DURATION_MS);
  });

  it("lets O open when O was chosen as the starter", () => {
    const outcome = playCell({ board: createEmptyBoard(), startMark: "O" }, 4, "O", { now });
    expect(outcome.ok && outcome.update).toMatchObject({
      version: 1,
      turn: "X",
      startMark: "O",
      status: "in_progress",
    });
    expect(outcome.ok && outcome.update.moves).toEqual([{ cell: 4, mark: "O", at: now }]);
  });

  it("finishes the game on three in a row", () => {
    const outcome = playCell({ board: board("XX.OO...."), version: 4 }, 2, "X", { now });
    expect(outcome.ok && outcome.update).toMatchObject({
      status: "finished",
      result: "X",
      winningLine: [0, 1, 2],
      finishedReason: "line",
      finishedAt: now,
      turnDeadline: null,
    });
  });

  it("finishes the game as a draw on a full board", () => {
    const outcome = playCell({ board: board("XOXXOOOX."), version: 8 }, 8, "X", { now });
    expect(outcome.ok && outcome.update).toMatchObject({
      status: "finished",
      result: "draw",
      finishedReason: "draw",
      winningLine: null,
    });
  });

  it.each([
    ["the cell is taken", "X........", 0, "O", "CELL_TAKEN"],
    ["it is the other player's turn", "X........", 4, "X", "NOT_YOUR_TURN"],
    ["the cell does not exist", ".........", 9, "X", "OUT_OF_RANGE"],
    ["the game is over", "XXXOO....", 8, "O", "GAME_OVER"],
  ] as const)("rejects a move when %s", (_name, cells, cell, mark, reason) => {
    expect(playCell({ board: board(cells) }, cell, mark as Mark)).toEqual({ ok: false, reason });
  });
});

describe("computerSeat", () => {
  it("is the empty seat of an AI game and null online", () => {
    expect(computerSeat({ mode: "ai", playerX: "u1" })).toBe("O");
    expect(computerSeat({ mode: "ai", playerO: "u1" })).toBe("X");
    expect(computerSeat({ mode: "online", playerX: "u1" })).toBeNull();
  });
});

describe("computer turn", () => {
  it("does nothing when it is the human's turn, online, or the game is not running", () => {
    expect(computerMoveUpdate(aiGame("........."))).toBeNull();
    expect(computerMoveUpdate(aiGame("X........", { mode: "online", playerO: "u2" }))).toBeNull();
    expect(computerMoveUpdate(aiGame("X........", { status: "finished" }))).toBeNull();
    expect(computerMoveUpdate(aiGame("XXXOO....", { status: "in_progress" }))).toBeNull();
  });

  it("opens the game when the computer plays X", () => {
    const game = aiGame(".........", { playerX: undefined, playerO: "human" });
    const update = computerMoveUpdate(game, { now });
    expect(update?.board.filter((c) => c === "X")).toHaveLength(1);
    expect(update).toMatchObject({ version: 1, turn: "O", status: "in_progress" });
  });

  it("opens the game when O was chosen as the starter", () => {
    const game = aiGame(".........", {
      playerX: "human",
      playerO: undefined,
      startMark: "O",
    });
    const update = computerMoveUpdate(game, { now });
    expect(update?.board.filter((c) => c === "O")).toHaveLength(1);
    expect(update).toMatchObject({ version: 1, turn: "X", startMark: "O" });
  });

  it("wins when it can, on medium and hard", () => {
    for (const aiDifficulty of ["medium", "hard"] as const) {
      // Computer is O with two in the middle row; X threatens nothing that needs blocking.
      const update = computerMoveUpdate(aiGame("X.XOO.X..", { aiDifficulty }), { now });
      expect(update).toMatchObject({ result: "O", finishedReason: "line", status: "finished" });
      expect(update?.board[5]).toBe("O");
    }
  });

  it("blocks the player's winning line on medium and hard", () => {
    for (const aiDifficulty of ["medium", "hard"] as const) {
      const update = computerMoveUpdate(aiGame("XX..O....", { aiDifficulty }), { now });
      expect(update?.board[2]).toBe("O");
    }
  });

  it("never plays an illegal move and answers quickly on every level", () => {
    for (const aiDifficulty of ["easy", "medium", "hard"] as const) {
      for (let first = 0; first < 9; first++) {
        const cells = [..."........."];
        cells[first] = "X";
        const game = aiGame(cells.join(""), { aiDifficulty });
        const started = performance.now();
        const update = computerMoveUpdate(game, { now, rng: () => 0.42 });
        expect(performance.now() - started).toBeLessThan(500);
        expect(update).not.toBeNull();
        const placed = update!.board.findIndex((c, i) => c === "O" && game.board[i] === null);
        expect(placed).toBeGreaterThanOrEqual(0);
        expect(game.board[placed]).toBeNull();
        expect(update!.board.filter((c) => c !== null)).toHaveLength(2);
      }
    }
  });

  it("applyComputerMove changes the game in memory, through set() when the document has it", () => {
    const plain = aiGame("X........");
    expect(applyComputerMove(plain, { now })).toBe(true);
    expect(plain.version).toBe(2);
    expect(plain.board.filter((c) => c === "O")).toHaveLength(1);

    const calls: Record<string, unknown>[] = [];
    const doc = {
      ...aiGame("X........"),
      set: (values: Record<string, unknown>) => calls.push(values),
    };
    expect(applyComputerMove(doc, { now })).toBe(true);
    expect(calls).toHaveLength(1);

    expect(applyComputerMove(aiGame("........."))).toBe(false);
  });
});
