import { describe, expect, it } from "vitest";
import { fillDays, lastDays } from "@/lib/stats/usage";

const now = new Date("2026-12-03T15:30:00Z");

describe("games per day", () => {
  it("covers the last 7 UTC days, oldest first, ending today", () => {
    expect(lastDays(now)).toEqual([
      "2026-11-27",
      "2026-11-28",
      "2026-11-29",
      "2026-11-30",
      "2026-12-01",
      "2026-12-02",
      "2026-12-03",
    ]);
  });

  it("shows zero for days without games and ignores older days", () => {
    const days = fillDays(
      [
        { _id: "2026-12-03", count: 5 },
        { _id: "2026-11-30", count: 2 },
        { _id: "2026-11-01", count: 9 },
      ],
      now,
    );
    expect(days).toHaveLength(7);
    expect(days.at(-1)).toEqual({ date: "2026-12-03", count: 5 });
    expect(days.find((d) => d.date === "2026-11-30")?.count).toBe(2);
    expect(days.reduce((sum, d) => sum + d.count, 0)).toBe(7);
  });
});
