import { connection } from "next/server";
import { ok, withApiHandler } from "@/lib/api/response";
import { requireUser } from "@/lib/auth/session";
import { getTournamentView } from "@/lib/tournaments/service";

const handler = withApiHandler(
  async (req: Request, ctx: RouteContext<"/api/v1/tournaments/[id]">) => {
    void req;
    const user = await requireUser();
    const { id } = await ctx.params;
    return ok(await getTournamentView(id, { id: user._id.toString(), role: user.role }));
  },
);

/** GET /api/v1/tournaments/{id}: tournament detail and bracket (REQ-TOUR-5). */
export async function GET(req: Request, ctx: RouteContext<"/api/v1/tournaments/[id]">) {
  await connection(); // request-time data: never prerender a logged-in bracket
  return handler(req, ctx);
}
