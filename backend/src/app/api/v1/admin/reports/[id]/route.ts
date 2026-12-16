import { connection } from "next/server";
import { ok, withApiHandler } from "@/lib/api/response";
import { requireAdmin } from "@/lib/auth/session";
import { resolveReport, resolveReportSchema } from "@/lib/chat/reports";

type Ctx = RouteContext<"/api/v1/admin/reports/[id]">;

/** POST /api/v1/admin/reports/{id}: dismiss, or mute or ban the sender (REQ-ADMIN-3). */
const handler = withApiHandler(async (req: Request, ctx: Ctx) => {
  const admin = await requireAdmin();
  const { id } = await ctx.params;
  const { action } = resolveReportSchema.parse(await req.json().catch(() => null));
  return ok(await resolveReport(id, action, admin._id.toString()));
});

export async function POST(req: Request, ctx: Ctx) {
  await connection();
  return handler(req, ctx);
}
