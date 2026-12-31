import type { Mark } from "@/lib/game/engine";
import type { FinishedReason, GameResult } from "@/lib/games/types";

export type { FinishedReason };

export function getFinishedMessage(result: GameResult | null, you: Mark | null): string {
  if (result === "draw") return "Draw";
  if (!result || !you) return "Game finished";
  return result === you ? "You won" : "You lost";
}

export function getFinishedReasonLabel(reason: FinishedReason): string {
  switch (reason) {
    case "line":
      return "Three in a row";
    case "draw":
      return "Board filled";
    case "resign":
      return "Resignation";
    case "timeout":
      return "Timeout";
    case "disconnect":
      return "Disconnect";
    case "walkover":
      return "Walkover: a player did not show up";
  }
}
