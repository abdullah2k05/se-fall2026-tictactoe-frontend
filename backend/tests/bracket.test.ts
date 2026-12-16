import { describe, expect, it } from "vitest";
import {
  advanceWinner,
  bracketSize,
  currentMatchFor,
  generateBracket,
  playableMatches,
  roundCount,
  type BracketMatch,
} from "@/lib/tournaments/bracket";

const ids = (n: number) => Array.from({ length: n }, (_, i) => `p${i + 1}`);
const round = (m: BracketMatch[], r: number) => m.filter((x) => x.round === r);

/** Plays every match with the first player winning and returns the champion. */
function playAll(start: BracketMatch[]) {
  let matches = start;
  let champion: string | null = null;
  for (let m = playableMatches(matches)[0]; m; m = playableMatches(matches)[0]) {
    const result = advanceWinner(matches, m.round, m.index, m.a as string);
    matches = result.matches;
    champion = result.champion;
  }
  return { matches, champion };
}

describe("bracket sizes", () => {
  it("rounds up to a power of two", () => {
    expect([2, 3, 4, 5, 8, 9].map(bracketSize)).toEqual([2, 4, 4, 8, 8, 16]);
    expect([2, 3, 5, 8].map(roundCount)).toEqual([1, 2, 3, 3]);
  });
});

describe("generateBracket", () => {
  it("2 players: one final, no byes", () => {
    const m = generateBracket(ids(2));
    expect(m).toHaveLength(1);
    expect(m[0]).toMatchObject({ round: 1, a: "p1", b: "p2", bye: false });
  });

  it("3 players: the top seed gets a bye into the final", () => {
    const m = generateBracket(ids(3));
    expect(round(m, 1)).toHaveLength(2);
    expect(round(m, 1)[0]).toMatchObject({ a: "p1", b: null, bye: true, winner: "p1" });
    expect(round(m, 1)[1]).toMatchObject({ a: "p2", b: "p3", bye: false });
    expect(round(m, 2)[0]).toMatchObject({ a: "p1", b: null });
  });

  it("4 players: two semi-finals, 1v4 and 2v3", () => {
    const m = generateBracket(ids(4));
    expect(m).toHaveLength(3);
    expect(round(m, 1).map((x) => [x.a, x.b])).toEqual([
      ["p1", "p4"],
      ["p2", "p3"],
    ]);
    expect(round(m, 1).every((x) => !x.bye)).toBe(true);
  });

  it("5 players: three byes and one real first-round match", () => {
    const m = generateBracket(ids(5));
    expect(m).toHaveLength(7);
    const first = round(m, 1);
    expect(first.filter((x) => x.bye)).toHaveLength(3);
    expect(first.find((x) => !x.bye)).toMatchObject({ a: "p4", b: "p5" });
    expect(round(m, 2).map((x) => [x.a, x.b])).toEqual([
      ["p1", null],
      ["p2", "p3"],
    ]);
  });

  it("8 players: 4 + 2 + 1 matches and the classic seeding", () => {
    const m = generateBracket(ids(8));
    expect(m).toHaveLength(7);
    expect(round(m, 1).map((x) => [x.a, x.b])).toEqual([
      ["p1", "p8"],
      ["p4", "p5"],
      ["p2", "p7"],
      ["p3", "p6"],
    ]);
  });

  it("rejects too few or duplicate players", () => {
    expect(() => generateBracket(ids(1))).toThrow(/at least 2/);
    expect(() => generateBracket(["a", "a"])).toThrow(/unique/);
  });
});

describe("advanceWinner", () => {
  it("moves the winner into the right slot of the next round", () => {
    const start = generateBracket(ids(4));
    const one = advanceWinner(start, 1, 0, "p4");
    expect(round(one.matches, 2)[0]).toMatchObject({ a: "p4", b: null });
    const two = advanceWinner(one.matches, 1, 1, "p2");
    expect(round(two.matches, 2)[0]).toMatchObject({ a: "p4", b: "p2" });
    expect(two.champion).toBeNull();
  });

  it("detects the champion when the final is won, and does not change its input", () => {
    const start = generateBracket(ids(2));
    const snapshot = JSON.stringify(start);
    const result = advanceWinner(start, 1, 0, "p2");
    expect(result.champion).toBe("p2");
    expect(JSON.stringify(start)).toBe(snapshot);
  });

  it("rejects unknown matches, strangers and a second result", () => {
    const start = generateBracket(ids(4));
    expect(() => advanceWinner(start, 9, 0, "p1")).toThrow(/no match/);
    expect(() => advanceWinner(start, 1, 0, "p2")).toThrow(/one of the two/);
    const done = advanceWinner(start, 1, 0, "p1").matches;
    expect(() => advanceWinner(done, 1, 0, "p1")).toThrow(/already/);
  });

  it.each([2, 3, 4, 5, 8, 13])("a full tournament of %i players ends with one champion", (n) => {
    const { matches, champion } = playAll(generateBracket(ids(n)));
    expect(champion).toBe("p1");
    expect(matches.every((x) => x.winner)).toBe(true);
  });
});

describe("playable matches", () => {
  it("lists matches with two players and no winner, and finds a player's match", () => {
    const m = generateBracket(ids(5));
    expect(playableMatches(m).map((x) => [x.round, x.index])).toEqual([
      [1, 1],
      [2, 1],
    ]);
    expect(currentMatchFor(m, "p4")).toMatchObject({ round: 1, index: 1 });
    expect(currentMatchFor(m, "p1")).toBeNull();
  });
});

describe("byes in a non-power-of-two field", () => {
  it("leaves a round-2 match ready to play right after generation (5 players)", async () => {
    const { generateBracket, playableMatches } = await import("@/lib/tournaments/bracket");
    const matches = generateBracket(["p1", "p2", "p3", "p4", "p5"]);
    const ready = playableMatches(matches).filter((m) => m.round === 2);
    expect(ready).toHaveLength(1);
  });
});
