import { connection } from "next/server";
import { ok, withApiHandler } from "@/lib/api/response";
import { requireUser } from "@/lib/auth/session";
import { listTournamentTitles } from "@/lib/tournaments/titles";

const handler = withApiHandler(async () => {
  const user = await requireUser();
  return ok(await listTournamentTitles(user._id.toString()));
});

/** GET /api/v1/users/me/titles: tournaments I won, newest first (REQ-TOUR-9). */
export async function GET(req: Request) {
  await connection(); // request-time data: never prerender a player's titles
  return handler(req, undefined as never);
}
