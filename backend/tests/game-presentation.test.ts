import { describe, expect, it } from "vitest";
import { getFinishedMessage, getFinishedReasonLabel } from "@/lib/games/presentation";

describe("game presentation", () => {
  it("shows the result from this player's perspective", () => {
    expect(getFinishedMessage("X", "X")).toBe("You won");
    expect(getFinishedMessage("O", "X")).toBe("You lost");
    expect(getFinishedMessage("draw", "X")).toBe("Draw");
    expect(getFinishedMessage("X", null)).toBe("Game finished");
  });

  it("labels the reason a game ended", () => {
    expect(getFinishedReasonLabel("resign")).toBe("Resignation");
    expect(getFinishedReasonLabel("timeout")).toBe("Timeout");
    expect(getFinishedReasonLabel("disconnect")).toBe("Disconnect");
  });
});
