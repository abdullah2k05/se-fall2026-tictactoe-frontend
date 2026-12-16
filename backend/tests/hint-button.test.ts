import { describe, expect, it } from "vitest";
import { cellName, hintMessage, MAX_HINTS } from "@/components/game/HintButton";

describe("hint text (REQ-AI-7)", () => {
  it("names every cell of the board", () => {
    expect([0, 1, 2, 3, 4, 5, 6, 7, 8].map(cellName)).toEqual([
      "top left",
      "top middle",
      "top right",
      "middle left",
      "center",
      "middle right",
      "bottom left",
      "bottom middle",
      "bottom right",
    ]);
  });

  it("builds the hint sentence", () => {
    expect(hintMessage(2)).toBe("Try the top right square");
    expect(hintMessage(4)).toBe("Try the center square");
  });

  it("allows three hints per game", () => {
    expect(MAX_HINTS).toBe(3);
  });
});
