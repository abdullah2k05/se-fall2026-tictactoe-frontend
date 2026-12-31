import { z } from "zod";
import { ok, withApiHandler } from "@/lib/api/response";
import { requireOrganizer } from "@/lib/auth/session";
import { decideJoinRequest } from "@/lib/tournaments/service";

const decisionSchema = z.object({ decision: z.enum(["accept", "decline"]) });

/** POST /api/v1/organizer/tournaments/{id}/requests/{userId}: accept or decline a join request. */
export const POST = withApiHandler(
  async (
    req: Request,
    ctx: RouteContext<"/api/v1/organizer/tournaments/[id]/requests/[userId]">,
  ) => {
    const user = await requireOrganizer();
    const { id, userId } = await ctx.params;
    const { decision } = decisionSchema.parse(await req.json().catch(() => null));
    return ok(
      await decideJoinRequest({ id: user._id.toString(), role: user.role }, id, userId, decision),
    );
  },
);
