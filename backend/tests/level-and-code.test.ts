import { describe, expect, it } from "vitest";
import {
  START_LEVEL,
  WINS_PER_LEVEL,
  levelFromWins,
  levelProgress,
  reachedNewLevel,
} from "@/lib/game/level";
import { GAME_CODE_LENGTH, generateGameCode, normalizeGameCode } from "@/lib/game/code";

describe("levels (REQ-LEVEL-1, 2, 3, 4, 6)", () => {
  it("starts at level 1", () => {
    expect(levelFromWins(0)).toBe(START_LEVEL);
  });

  it("goes up by one after every 20 wins", () => {
    expect(levelFromWins(WINS_PER_LEVEL - 1)).toBe(1);
    expect(levelFromWins(WINS_PER_LEVEL)).toBe(2);
    expect(levelFromWins(59)).toBe(3);
    expect(levelFromWins(60)).toBe(4);
  });

  it("never goes down, because only wins are counted", () => {
    let last = 1;
    for (let wins = 0; wins <= 100; wins++) {
      const level = levelFromWins(wins);
      expect(level).toBeGreaterThanOrEqual(last);
      last = level;
    }
  });

  it("ignores bad input", () => {
    expect(levelFromWins(-5)).toBe(1);
    expect(levelFromWins(Number.NaN)).toBe(1);
  });

  it("tells how many wins are needed for the next level", () => {
    expect(levelProgress(0)).toEqual({ level: 1, winsToNextLevel: 20 });
    expect(levelProgress(19)).toEqual({ level: 1, winsToNextLevel: 1 });
    expect(levelProgress(20)).toEqual({ level: 2, winsToNextLevel: 20 });
  });

  it("detects the win that reaches a new level", () => {
    expect(reachedNewLevel(19, 20)).toBe(true);
    expect(reachedNewLevel(5, 6)).toBe(false);
  });
});

describe("game codes (REQ-GAME-3, 4)", () => {
  it("makes short codes without confusing characters", () => {
    for (let i = 0; i < 200; i++) {
      const code = generateGameCode();
      expect(code).toHaveLength(GAME_CODE_LENGTH);
      expect(code).toMatch(/^[A-HJKMNP-Z2-9]+$/);
    }
  });

  it("accepts codes typed in lower case or with spaces", () => {
    const code = generateGameCode();
    expect(normalizeGameCode(` ${code.toLowerCase()} `)).toBe(code);
  });

  it("rejects codes that cannot exist", () => {
    expect(normalizeGameCode("ABC")).toBeNull();
    expect(normalizeGameCode("ABCDE0")).toBeNull();
    expect(normalizeGameCode("")).toBeNull();
  });
});
