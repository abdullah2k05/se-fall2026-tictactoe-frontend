import { describe, expect, it } from "vitest";
import { historyQuerySchema, toHistoryEntry, type HistoryGame } from "@/lib/stats/history";

const ME = "u1";
const names = new Map([["u2", "Bob"]]);
const ended = new Date("2026-11-27T12:00:00.000Z");

const online: HistoryGame = {
  _id: "g1",
  mode: "online",
  result: "X",
  playerX: ME,
  playerO: "u2",
  finishedAt: ended,
  updatedAt: new Date("2026-11-27T12:00:05.000Z"),
};

describe("toHistoryEntry (REQ-STATS-1)", () => {
  it("shows a win against the opponent by name", () => {
    expect(toHistoryEntry(online, ME, names)).toEqual({
      id: "g1",
      opponent: "Bob",
      mode: "online",
      result: "win",
      date: ended.toISOString(),
    });
  });

  it("gives the result from my side", () => {
    expect(toHistoryEntry({ ...online, result: "O" }, ME, names)?.result).toBe("loss");
    expect(toHistoryEntry({ ...online, result: "draw" }, ME, names)?.result).toBe("draw");
    expect(toHistoryEntry(online, "u2", new Map([[ME, "Alice"]]))).toMatchObject({
      opponent: "Alice",
      result: "loss",
    });
  });

  it("names the computer and its difficulty in AI games", () => {
    const ai: HistoryGame = { ...online, mode: "ai", playerO: null, aiDifficulty: "hard" };
    expect(toHistoryEntry(ai, ME, names)).toMatchObject({
      opponent: "Computer (hard)",
      mode: "ai",
    });
  });

  it("falls back to the last update time and an unknown opponent", () => {
    const entry = toHistoryEntry({ ...online, finishedAt: null, playerO: "u9" }, ME, names);
    expect(entry?.date).toBe("2026-11-27T12:00:05.000Z");
    expect(entry?.opponent).toBe("Unknown player");
  });

  it("skips games I did not play or that have no result", () => {
    expect(toHistoryEntry(online, "u3", names)).toBeNull();
    expect(toHistoryEntry({ ...online, result: null }, ME, names)).toBeNull();
  });
});

describe("historyQuerySchema", () => {
  it("defaults to page 1 and rejects bad pages", () => {
    expect(historyQuerySchema.parse({}).page).toBe(1);
    expect(historyQuerySchema.parse({ page: "3" }).page).toBe(3);
    expect(historyQuerySchema.safeParse({ page: "0" }).success).toBe(false);
    expect(historyQuerySchema.safeParse({ page: "abc" }).success).toBe(false);
  });
});
