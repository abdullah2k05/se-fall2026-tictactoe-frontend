import { ok, withApiHandler } from "@/lib/api/response";
import { requireUser } from "@/lib/auth/session";
import { registerForTournament, withdrawFromTournament } from "@/lib/tournaments/service";

const handler = withApiHandler(
  async (req: Request, ctx: RouteContext<"/api/v1/tournaments/[id]/register">) => {
    void req;
    const user = await requireUser();
    const { id } = await ctx.params;
    const actor = { _id: user._id.toString(), isGuest: user.isGuest, role: user.role };
    return ok(await registerForTournament(actor, id));
  },
);

/** POST /api/v1/tournaments/{id}/register (REQ-TOUR-2). */
export const POST = handler;

const withdraw = withApiHandler(
  async (req: Request, ctx: RouteContext<"/api/v1/tournaments/[id]/register">) => {
    void req;
    const user = await requireUser();
    const { id } = await ctx.params;
    const actor = { _id: user._id.toString(), isGuest: user.isGuest, role: user.role };
    return ok(await withdrawFromTournament(actor, id));
  },
);

/** DELETE /api/v1/tournaments/{id}/register: withdraw before the start (REQ-TOUR-3). */
export const DELETE = withdraw;
