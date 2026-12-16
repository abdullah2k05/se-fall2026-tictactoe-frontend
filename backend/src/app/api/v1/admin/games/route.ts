import { connection } from "next/server";
import { ok, withApiHandler } from "@/lib/api/response";
import { requireAdmin } from "@/lib/auth/session";
import { listActiveGames } from "@/lib/games/admin";

/** GET /api/v1/admin/games: waiting and running games, stuck ones first (REQ-ADMIN-5). */
const handler = withApiHandler(async () => {
  await requireAdmin();
  return ok(await listActiveGames());
});

export async function GET(req: Request) {
  await connection();
  return handler(req, undefined as never);
}
