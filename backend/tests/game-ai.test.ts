import { describe, expect, it } from "vitest";
import { ApiError } from "@/lib/api/errors";
import { chooseMove, EASY_WIN_CHANCE, getHint, type Difficulty } from "@/lib/ai";
import {
  applyMove,
  checkMove,
  createEmptyBoard,
  emptyCells,
  getNextMark,
  getWinner,
  isGameOver,
  otherMark,
  type Board,
  type Mark,
} from "@/lib/game/engine";

const board = (s: string): Board => s.split("").map((c) => (c === "X" || c === "O" ? c : null));

/** A small deterministic random generator so the tests give the same result every run. */
function seeded(seed: number) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A generator that returns the given values one by one. */
function sequence(values: number[]) {
  let i = 0;
  return () => values[Math.min(i++, values.length - 1)];
}

describe("medium level (REQ-AI-1)", () => {
  it("takes a winning move", () => {
    // X to move, X has 0 and 1: cell 2 wins.
    expect(chooseMove(board("XX-OO----"), "X", "medium")).toBe(2);
  });

  it("blocks the opponent's immediate win", () => {
    // O to move, X threatens 0-1-2 at cell 2 and O has no win.
    expect(chooseMove(board("XX--O----"), "O", "medium")).toBe(2);
  });

  it("prefers the centre, then a corner", () => {
    expect(chooseMove(createEmptyBoard(), "X", "medium")).toBe(4);
    expect([0, 2, 6, 8]).toContain(chooseMove(board("----X----"), "O", "medium"));
  });
});

describe("easy level (REQ-AI-4)", () => {
  // X to move and cell 2 wins. Free cells are 2, 5, 6, 7, 8.
  const winning = board("XX-OO----");

  it("takes the winning move when the dice say so", () => {
    expect(chooseMove(winning, "X", "easy", sequence([0.1]))).toBe(2);
  });

  it("misses the winning move when the dice say so", () => {
    const cell = chooseMove(winning, "X", "easy", sequence([0.9, 0.9]));
    expect(cell).not.toBe(2);
    expect(checkMove(winning, cell, "X").ok).toBe(true);
  });

  it("takes a winning move about half of the time", () => {
    const rng = seeded(7);
    let wins = 0;
    const trials = 2000;
    for (let i = 0; i < trials; i++) {
      if (chooseMove(winning, "X", "easy", rng) === 2) wins++;
    }
    expect(wins / trials).toBeGreaterThan(EASY_WIN_CHANCE - 0.05);
    expect(wins / trials).toBeLessThan(EASY_WIN_CHANCE + 0.05);
  });

  it("can be beaten by a perfect player (it makes mistakes)", () => {
    // A blocker that always blocks and wins when possible beats easy in some of 40 seeded games.
    const rng = seeded(11);
    let easyLosses = 0;
    for (let i = 0; i < 40; i++) {
      let b = createEmptyBoard();
      while (!isGameOver(b)) {
        const mark = getNextMark(b);
        const cell = mark === "X" ? chooseMove(b, "X", "hard") : chooseMove(b, "O", "easy", rng);
        b = applyMove(b, cell, mark);
      }
      if (getWinner(b)?.winner === "X") easyLosses++;
    }
    expect(easyLosses).toBeGreaterThan(0);
  });
});

describe("hard level never loses (REQ-AI-5, NFR-10)", () => {
  /**
   * Plays the hard AI against every possible sequence of opponent moves and counts the finished
   * games. The opponent must never win.
   */
  function playAll(b: Board, aiMark: Mark): number {
    const result = getWinner(b);
    if (result) {
      expect(result.winner).toBe(aiMark);
      return 1;
    }
    if (isGameOver(b)) return 1;

    const toMove = getNextMark(b);
    if (toMove === aiMark) {
      return playAll(applyMove(b, chooseMove(b, aiMark, "hard"), aiMark), aiMark);
    }
    return emptyCells(b).reduce(
      (games, cell) => games + playAll(applyMove(b, cell, toMove), aiMark),
      0,
    );
  }

  it("never loses when it plays X (first)", () => {
    expect(playAll(createEmptyBoard(), "X")).toBeGreaterThan(50);
  });

  it("never loses when it plays O (second)", () => {
    expect(playAll(createEmptyBoard(), "O")).toBeGreaterThan(50);
  });

  it("wins when the opponent makes a mistake", () => {
    // X: 0, O: 1 (edge, a mistake). Hard X should be able to force a win.
    let b = applyMove(applyMove(createEmptyBoard(), 0, "X"), 1, "O");
    while (!isGameOver(b)) {
      const mark = getNextMark(b);
      b = applyMove(b, mark === "X" ? chooseMove(b, "X", "hard") : emptyCells(b)[0], mark);
    }
    expect(getWinner(b)?.winner).toBe("X");
  });
});

describe("same rules as human players (REQ-AI-3)", () => {
  const levels: Difficulty[] = ["easy", "medium", "hard"];

  it("only plays moves that the game engine accepts", () => {
    const rng = seeded(3);
    for (const level of levels) {
      for (let game = 0; game < 40; game++) {
        let b = createEmptyBoard();
        while (!isGameOver(b)) {
          const mark = getNextMark(b);
          const cell = chooseMove(b, mark, level, rng);
          expect(checkMove(b, cell, mark)).toEqual({ ok: true });
          b = applyMove(b, cell, mark);
        }
      }
    }
    // 120 full games with minimax take about 2.5 s; give slow CI machines room.
  }, 20_000);

  it("refuses to move on a finished board", () => {
    expect(() => chooseMove(board("XXXOO----"), "O", "hard")).toThrow(ApiError);
  });

  it("refuses to move when it is not the computer's turn", () => {
    try {
      chooseMove(createEmptyBoard(), "O", "medium");
      expect.unreachable();
    } catch (error) {
      expect(error).toBeInstanceOf(ApiError);
      expect((error as ApiError).code).toBe("INVALID_MOVE");
    }
  });

  it("can play as X or as O (REQ-AI-6)", () => {
    expect(emptyCells(createEmptyBoard())).toContain(chooseMove(createEmptyBoard(), "X", "hard"));
    expect(checkMove(board("X--------"), chooseMove(board("X--------"), "O", "hard"), "O").ok).toBe(
      true,
    );
  });
});

describe("speed (REQ-AI-2, NFR-10)", () => {
  it("answers within one second on the emptiest board", () => {
    const start = performance.now();
    chooseMove(createEmptyBoard(), "X", "hard");
    expect(performance.now() - start).toBeLessThan(1000);
  });

  it("answers within 100 ms on average for a first move", () => {
    const runs = 20;
    const start = performance.now();
    for (let i = 0; i < runs; i++) chooseMove(createEmptyBoard(), "X", "hard");
    expect((performance.now() - start) / runs).toBeLessThan(100);
  });
});

describe("hint (REQ-AI-7)", () => {
  it("suggests the winning move when there is one", () => {
    expect(getHint(board("XX-OO----"), "X")).toBe(2);
  });

  it("suggests a block when the opponent threatens to win", () => {
    expect(getHint(board("XX--O----"), "O")).toBe(2);
  });

  it("is only available to the player whose turn it is", () => {
    expect(() => getHint(createEmptyBoard(), "O")).toThrow(ApiError);
    expect(otherMark("X")).toBe("O");
  });
});
