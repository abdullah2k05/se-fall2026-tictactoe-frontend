import { connection } from "next/server";
import { ok, withApiHandler } from "@/lib/api/response";
import { requireAdmin } from "@/lib/auth/session";
import { listReports, reportsQuerySchema } from "@/lib/chat/reports";

/** GET /api/v1/admin/reports?status=open: reported chat messages (REQ-ADMIN-3). */
const handler = withApiHandler(async (req: Request) => {
  await requireAdmin();
  const { status } = reportsQuerySchema.parse(
    Object.fromEntries(new URL(req.url).searchParams.entries()),
  );
  return ok(await listReports(status));
});

export async function GET(req: Request) {
  await connection();
  return handler(req, undefined as never);
}
