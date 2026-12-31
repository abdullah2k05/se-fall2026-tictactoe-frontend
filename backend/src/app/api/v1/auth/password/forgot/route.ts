import { connection } from "next/server";
import { ok, withApiHandler } from "@/lib/api/response";
import { publicOrigin } from "@/lib/auth/google";
import { requestPasswordReset } from "@/lib/auth/password-reset";
import { forgotPasswordSchema } from "@/lib/auth/schemas";

/** The site address put in the emailed link: APP_URL when set, else the address of this request. */
function siteOrigin(req: Request): string {
  return process.env.APP_URL?.trim() || publicOrigin(req);
}

/**
 * POST /api/v1/auth/password/forgot: emails a reset link (REQ-ACC-5). The answer is the same
 * whether or not the email belongs to an account.
 */
export const POST = withApiHandler(async (req) => {
  await connection();
  const { email } = forgotPasswordSchema.parse(await req.json().catch(() => null));
  return ok(await requestPasswordReset(email, siteOrigin(req)));
});
