import { connection } from "next/server";
import { ok, withApiHandler } from "@/lib/api/response";
import { requireUser } from "@/lib/auth/session";
import { listTournaments } from "@/lib/tournaments/service";

const handler = withApiHandler(async () => {
  const user = await requireUser();
  return ok(await listTournaments(user._id.toString()));
});

/** GET /api/v1/tournaments: upcoming, running and finished tournaments (REQ-TOUR-2). */
export async function GET(req: Request) {
  await connection(); // request-time data: never prerender a logged-in listing
  return handler(req, undefined as never);
}
