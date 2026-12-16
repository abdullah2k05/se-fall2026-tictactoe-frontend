import { ok, withApiHandler } from "@/lib/api/response";
import { requireSession } from "@/lib/auth/session";
import { reportBodySchema, reportMessage } from "@/lib/chat/reports";

type Ctx = RouteContext<"/api/v1/games/[id]/chat/[messageId]/report">;

/** POST /api/v1/games/{id}/chat/{messageId}/report: report the opponent's message (REQ-CHAT-6). */
export const POST = withApiHandler(async (req: Request, ctx: Ctx) => {
  const session = requireSession(req);
  const { id, messageId } = await ctx.params;
  const { reason } = reportBodySchema.parse(await req.json().catch(() => null));
  return ok(await reportMessage(session.userId, id, messageId, reason), 201);
});
