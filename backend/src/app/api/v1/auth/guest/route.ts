import { connection } from "next/server";
import { ok, withApiHandler } from "@/lib/api/response";
import { createSession } from "@/lib/auth/session";
import { createGuestUser } from "@/lib/users/guest";
import { toPublicUser } from "@/lib/users/public";

/** POST /api/v1/auth/guest: start a guest session without an email or password (REQ-GUEST-1). */
export const POST = withApiHandler(async () => {
  await connection();

  const user = await createGuestUser();
  await createSession(user._id.toString());

  return ok(toPublicUser(user), 201);
});
