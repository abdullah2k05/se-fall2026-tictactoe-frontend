import { ok, withApiHandler } from "@/lib/api/response";
import { requireOrganizer } from "@/lib/auth/session";
import { cancelTournament } from "@/lib/tournaments/service";

/** POST /api/v1/organizer/tournaments/{id}/cancel: stop an open or running tournament. */
export const POST = withApiHandler(
  async (req: Request, ctx: RouteContext<"/api/v1/organizer/tournaments/[id]/cancel">) => {
    void req;
    const user = await requireOrganizer();
    const { id } = await ctx.params;
    return ok(await cancelTournament(id, { id: user._id.toString(), role: user.role }));
  },
);
