import { connection } from "next/server";
import { ok, withApiHandler } from "@/lib/api/response";
import { loginSchema } from "@/lib/auth/schemas";
import { createSession } from "@/lib/auth/session";
import { codeNeededAtLogin, startTwoFactorLogin } from "@/lib/auth/two-factor";
import { authenticateUser } from "@/lib/users/login";
import { toPublicUser } from "@/lib/users/public";

/**
 * POST /api/v1/auth/login: log in with a username or email (REQ-ACC-2, NFR-3). Accounts with
 * two-factor login get `{ twoFactorRequired, challengeId, email }` instead of a session.
 */
export const POST = withApiHandler(async (req) => {
  await connection();
  const { identifier, password } = loginSchema.parse(await req.json().catch(() => null));

  const user = await authenticateUser(identifier, password);
  // The password alone does not log in a sign-up that never entered its code, or an account with
  // two-factor login on: a code is emailed first (NFR-2).
  const purpose = codeNeededAtLogin(user);
  if (purpose) return ok(await startTwoFactorLogin(user, purpose));
  await createSession(user._id.toString());

  return ok(toPublicUser(user));
});
