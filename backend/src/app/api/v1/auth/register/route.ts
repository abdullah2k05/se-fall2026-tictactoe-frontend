import { connection } from "next/server";
import { ok, withApiHandler } from "@/lib/api/response";
import { registerSchema } from "@/lib/auth/schemas";
import { startTwoFactorLogin } from "@/lib/auth/two-factor";
import { createRegisteredUser } from "@/lib/users/create";

/**
 * POST /api/v1/auth/register: create a player account (REQ-ACC-1). No session yet: a 6-digit code
 * is emailed and the account is logged in by POST /auth/2fa/verify once the code is entered (NFR-2).
 */
export const POST = withApiHandler(async (req) => {
  await connection();
  const input = registerSchema.parse(await req.json().catch(() => null));

  const user = await createRegisteredUser(input);

  return ok(await startTwoFactorLogin(user, "signup"), 201);
});
