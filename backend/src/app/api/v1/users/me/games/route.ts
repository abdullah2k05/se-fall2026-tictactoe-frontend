import { connection } from "next/server";
import { ok, withApiHandler } from "@/lib/api/response";
import { requireUser } from "@/lib/auth/session";
import { historyQuerySchema, listGameHistory } from "@/lib/stats/history";

const handler = withApiHandler(async (req) => {
  const user = await requireUser();
  const { page } = historyQuerySchema.parse({
    page: new URL(req.url).searchParams.get("page") ?? undefined,
  });
  return ok(await listGameHistory(user._id.toString(), page));
});

/** GET /api/v1/users/me/games?page=: my finished games, newest first (REQ-STATS-1, 3). */
export async function GET(req: Request) {
  await connection(); // request-time data: never prerender a player's history
  return handler(req, undefined as never);
}
