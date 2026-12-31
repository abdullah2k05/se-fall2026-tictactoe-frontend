import { connection } from "next/server";
import { ok, withApiHandler } from "@/lib/api/response";
import { adminUserRoleSchema } from "@/lib/auth/schemas";
import { requireAdmin } from "@/lib/auth/session";
import { setUserRole } from "@/lib/users/admin";
import { objectIdSchema } from "@/lib/validation/common";

const handler = withApiHandler(
  async (req: Request, ctx: RouteContext<"/api/v1/admin/users/[id]/role">) => {
    await requireAdmin();
    const { id } = await ctx.params;
    objectIdSchema.parse(id);
    const { role } = adminUserRoleSchema.parse(await req.json().catch(() => null));
    return ok(await setUserRole(id, role));
  },
);

/** PATCH /api/v1/admin/users/{id}/role: the super admin grants or removes the organizer role. */
export async function PATCH(req: Request, ctx: RouteContext<"/api/v1/admin/users/[id]/role">) {
  await connection();
  return handler(req, ctx);
}
