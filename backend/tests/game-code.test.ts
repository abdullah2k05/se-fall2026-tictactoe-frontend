import { describe, expect, it } from "vitest";
import { normalizeInviteCode } from "@/lib/games/code";

describe("normalizeInviteCode", () => {
  it("accepts lowercase codes and removes pasted spaces", () => {
    expect(normalizeInviteCode(" ab c 12 ")).toBe("ABC12");
  });

  it("returns an empty string for a blank code", () => {
    expect(normalizeInviteCode("   ")).toBe("");
  });
});
