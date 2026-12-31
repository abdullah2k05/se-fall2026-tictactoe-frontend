import { getHint } from "@/lib/ai";
import { aiHintRequestSchema } from "@/lib/ai/schema";
import { ok, withApiHandler } from "@/lib/api/response";

/** POST /api/v1/ai/hint: the move the hard AI would play for the player to move (REQ-AI-7). */
export const POST = withApiHandler(async (req) => {
  const body = aiHintRequestSchema.parse(await req.json().catch(() => null));
  return ok({ cell: getHint(body.board, body.mark, body.startMark) });
});
