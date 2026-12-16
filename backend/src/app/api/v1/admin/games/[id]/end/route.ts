import { connection } from "next/server";
import { ok, withApiHandler } from "@/lib/api/response";
import { requireAdmin } from "@/lib/auth/session";
import { endGameAsAdmin } from "@/lib/games/admin";

/** POST /api/v1/admin/games/{id}/end: ends a stuck game as "aborted"; no stats change. */
const handler = withApiHandler(
  async (req: Request, ctx: RouteContext<"/api/v1/admin/games/[id]/end">) => {
    void req;
    await requireAdmin();
    const { id } = await ctx.params;
    return ok(await endGameAsAdmin(id));
  },
);

export async function POST(req: Request, ctx: RouteContext<"/api/v1/admin/games/[id]/end">) {
  await connection();
  return handler(req, ctx);
}
