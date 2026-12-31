import { connection } from "next/server";
import { ok, withApiHandler } from "@/lib/api/response";
import { clearSession } from "@/lib/auth/session";

/** POST /api/v1/auth/logout: clear the login cookie (REQ-ACC-4). */
export const POST = withApiHandler(async () => {
  await connection();
  await clearSession();
  return ok({ loggedOut: true });
});
