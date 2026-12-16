import { connection } from "next/server";
import { ok, withApiHandler } from "@/lib/api/response";
import { requireAdmin } from "@/lib/auth/session";
import { resetLeaderboard } from "@/lib/stats/leaderboard";

/** POST /api/v1/admin/leaderboard/reset: start a new leaderboard season (REQ-ADMIN-6). */
const handler = withApiHandler(async () => {
  await requireAdmin();
  return ok(await resetLeaderboard());
});

export async function POST(req: Request) {
  await connection();
  return handler(req, undefined as never);
}
