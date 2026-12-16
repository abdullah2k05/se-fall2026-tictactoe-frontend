import { ok, withApiHandler } from "@/lib/api/response";
import { requireOrganizer } from "@/lib/auth/session";
import { startTournament } from "@/lib/tournaments/service";

/** POST /api/v1/organizer/tournaments/{id}/start: build the bracket and create the first games. */
export const POST = withApiHandler(
  async (req: Request, ctx: RouteContext<"/api/v1/organizer/tournaments/[id]/start">) => {
    void req;
    const user = await requireOrganizer();
    const { id } = await ctx.params;
    return ok(await startTournament(id, { id: user._id.toString(), role: user.role }));
  },
);
