import { connection } from "next/server";
import { z } from "zod";
import { ok, withApiHandler } from "@/lib/api/response";
import { verifyTwoFactorLogin } from "@/lib/auth/two-factor";

const verifySchema = z.object({
  challengeId: z.string().min(1),
  code: z
    .string()
    .trim()
    .regex(/^\d{6}$/, "The code has 6 digits."),
});

/** POST /api/v1/auth/2fa/verify: second login step; sets the session cookie (NFR-2). */
export const POST = withApiHandler(async (req) => {
  await connection();
  const { challengeId, code } = verifySchema.parse(await req.json().catch(() => null));
  return ok(await verifyTwoFactorLogin(challengeId, code));
});
