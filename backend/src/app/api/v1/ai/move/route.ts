import { chooseMove } from "@/lib/ai";
import { aiMoveRequestSchema } from "@/lib/ai/schema";
import { ok, withApiHandler } from "@/lib/api/response";
import { applyMove, getWinner, isBoardFull } from "@/lib/game/engine";

/**
 * POST /api/v1/ai/move: the computer's reply for a given board (REQ-AI-1 to REQ-AI-6).
 * Stateless, so other teams can use our Game AI without our accounts or games.
 */
export const POST = withApiHandler(async (req) => {
  const body = aiMoveRequestSchema.parse(await req.json().catch(() => null));
  const cell = chooseMove(body.board, body.aiMark, body.difficulty, Math.random, body.startMark);
  const board = applyMove(body.board, cell, body.aiMark);
  const result = getWinner(board);

  return ok({
    cell,
    board,
    status: result ? "won" : isBoardFull(board) ? "draw" : "in_progress",
    winner: result?.winner ?? null,
    winningLine: result?.line ?? null,
  });
});
