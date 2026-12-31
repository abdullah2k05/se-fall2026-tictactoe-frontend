import { connection } from "next/server";
import { ok, withApiHandler } from "@/lib/api/response";
import { objectIdSchema } from "@/lib/validation/common";
import { adminUserUpdateSchema } from "@/lib/auth/schemas";
import { requireAdmin } from "@/lib/auth/session";
import { updateAdminUser } from "@/lib/users/admin";

const handler = withApiHandler(
  async (req: Request, ctx: RouteContext<"/api/v1/admin/users/[id]">) => {
    const admin = await requireAdmin();
    const { id } = await ctx.params;
    objectIdSchema.parse(id);
    const input = adminUserUpdateSchema.parse(await req.json().catch(() => null));

    return ok(await updateAdminUser(id, input, admin._id.toString()));
  },
);

/** PATCH /api/v1/admin/users/{id}: status, forced rename or chat mute (REQ-ADMIN-2, 3, 4). */
export async function PATCH(req: Request, ctx: RouteContext<"/api/v1/admin/users/[id]">) {
  await connection();
  return handler(req, ctx);
}
