import { ok, withApiHandler } from "@/lib/api/response";
import { requireUser } from "@/lib/auth/session";
import { playMove } from "@/lib/games/moves";
import { moveSchema } from "@/lib/games/types";

/** POST /api/v1/games/{id}/moves: place a mark (REQ-GAME-6, REQ-GAME-7). */
export const POST = withApiHandler(async (req, ctx: RouteContext<"/api/v1/games/[id]/moves">) => {
  const { id } = await ctx.params;
  const { cell, version } = moveSchema.parse(await req.json().catch(() => null));
  // The account check runs at the same time as loading the game.
  const user = requireUser();
  user.catch(() => {}); // playMove awaits it; this only avoids an unhandled-rejection warning
  return ok(await playMove(user, id, cell, version));
});
