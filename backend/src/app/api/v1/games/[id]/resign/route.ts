import { ok, withApiHandler } from "@/lib/api/response";
import { requireUser } from "@/lib/auth/session";
import { resignGame } from "@/lib/games/service";

/** POST /api/v1/games/{id}/resign: the other player wins (REQ-GAME-11). */
export const POST = withApiHandler(async (req, ctx: RouteContext<"/api/v1/games/[id]/resign">) => {
  void req;
  const user = await requireUser();
  const { id } = await ctx.params;
  return ok(await resignGame(user, id));
});
