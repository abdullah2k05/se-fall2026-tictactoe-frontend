import { connection } from "next/server";
import { ok, withApiHandler } from "@/lib/api/response";
import { resetPassword } from "@/lib/auth/password-reset";
import { resetPasswordSchema } from "@/lib/auth/schemas";

/** POST /api/v1/auth/password/reset: sets a new password with the token from the link (REQ-ACC-5). */
export const POST = withApiHandler(async (req) => {
  await connection();
  const { token, password } = resetPasswordSchema.parse(await req.json().catch(() => null));
  return ok(await resetPassword(token, password));
});
