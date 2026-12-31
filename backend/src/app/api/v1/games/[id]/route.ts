import { ok, withApiHandler } from "@/lib/api/response";
import { requireSessionUserId } from "@/lib/auth/session";
import { getGame } from "@/lib/games/moves";

/** GET /api/v1/games/{id}: full current state of a game for any logged-in viewer (REQ-DEV-2). */
export const GET = withApiHandler(async (req, ctx: RouteContext<"/api/v1/games/[id]">) => {
  void req;
  const [viewerId, { id }] = await Promise.all([requireSessionUserId(), ctx.params]);
  return ok(await getGame(viewerId, id));
});
