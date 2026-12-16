import { connection } from "next/server";
import { ok, withApiHandler } from "@/lib/api/response";
import { requireUser } from "@/lib/auth/session";
import { toPublicUser } from "@/lib/users/public";

const handler = withApiHandler(async () => {
  const user = await requireUser();
  return ok(toPublicUser(user));
});

/** GET /api/v1/users/me: the logged-in player's public profile and level (REQ-ACC-6). */
export async function GET(req: Request) {
  await connection(); // request-time data: never prerender a logged-in profile
  return handler(req, undefined as never);
}
