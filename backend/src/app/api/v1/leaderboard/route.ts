import { connection } from "next/server";
import { ok, withApiHandler } from "@/lib/api/response";
import { getCurrentUser } from "@/lib/auth/session";
import { getLeaderboard, leaderboardQuerySchema } from "@/lib/stats/leaderboard";

const handler = withApiHandler(async (req) => {
  const { limit } = leaderboardQuerySchema.parse({
    limit: new URL(req.url).searchParams.get("limit") ?? undefined,
  });
  const user = await getCurrentUser();
  const meId = user && !user.isGuest ? user._id.toString() : null;
  return ok(await getLeaderboard(limit, meId));
});

/** GET /api/v1/leaderboard?limit=20: top registered players and my own rank (REQ-STATS-4, 6, 7). */
export async function GET(req: Request) {
  await connection(); // rankings change after every game: never prerender
  return handler(req, undefined as never);
}
