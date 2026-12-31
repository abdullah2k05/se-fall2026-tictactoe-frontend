import { connection } from "next/server";
import { ok, withApiHandler } from "@/lib/api/response";
import { requireAdmin } from "@/lib/auth/session";
import { getUsageStats } from "@/lib/stats/usage";

/** GET /api/v1/admin/stats: users, active players, games per day and tournaments (REQ-ADMIN-7). */
const handler = withApiHandler(async () => {
  await requireAdmin();
  return ok(await getUsageStats());
});

export async function GET(req: Request) {
  await connection();
  return handler(req, undefined as never);
}
