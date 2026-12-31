import { connection } from "next/server";
import { z } from "zod";
import { ok, withApiHandler } from "@/lib/api/response";
import { requireUser } from "@/lib/auth/session";
import { setTwoFactor } from "@/lib/auth/two-factor";

const toggleSchema = z.object({ enabled: z.boolean(), password: z.string().min(1) });

/** POST /api/v1/auth/2fa: turn two-factor login on or off; needs the password (NFR-2). */
export const POST = withApiHandler(async (req) => {
  await connection();
  const user = await requireUser();
  const { enabled, password } = toggleSchema.parse(await req.json().catch(() => null));
  return ok(await setTwoFactor(user._id.toString(), enabled, password));
});
