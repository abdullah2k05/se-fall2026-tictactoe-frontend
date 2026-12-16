import type { HydratedDocument } from "mongoose";
import { ApiError } from "@/lib/api/errors";
import { verifyPassword } from "@/lib/auth/password";
import { loginSchema } from "@/lib/auth/schemas";
import { ensureSuperAdmin, isSuperAdminEmail } from "@/lib/auth/super-admin";
import { connectToDatabase } from "@/lib/db/mongodb";
import { User, type UserDoc } from "@/models/User";

export const MAX_FAILED_LOGINS = 5;
export const LOCK_DURATION_MS = 15 * 60 * 1000;
const GENERIC_ERROR = "Invalid username or password.";

function lockTime(value: Date | null | undefined): number {
  const time = value instanceof Date ? value.getTime() : Number(value);
  return Number.isFinite(time) ? time : 0;
}

/** True while the account is still locked (NFR-3). */
export function isAccountLocked(lockedUntil: Date | null | undefined, now = Date.now()): boolean {
  return lockTime(lockedUntil) > now;
}

/** Increments failures and locks the account on the fifth failure. */
export function failedLoginUpdate(failedLogins: number | undefined, now = Date.now()) {
  const count = (Number.isFinite(failedLogins) ? (failedLogins as number) : 0) + 1;
  return {
    failedLogins: count,
    lockedUntil: count >= MAX_FAILED_LOGINS ? new Date(now + LOCK_DURATION_MS) : null,
  };
}

/** Clears failures and any lock after a successful login. */
export function successfulLoginUpdate() {
  return { failedLogins: 0, lockedUntil: null };
}

/** Verifies credentials and applies brute-force protection. Returns the user or throws ApiError. */
export async function authenticateUser(
  identifier: string,
  password: string,
): Promise<HydratedDocument<UserDoc>> {
  const parsed = loginSchema.parse({ identifier, password });
  await connectToDatabase();

  const key = parsed.identifier.trim();
  if (isSuperAdminEmail(key)) await ensureSuperAdmin();
  const query = key.includes("@") ? { email: key.toLowerCase() } : { username: key };
  const user = await User.findOne(query).select("+passwordHash +failedLogins +lockedUntil");
  if (!user) throw new ApiError("UNAUTHORIZED", GENERIC_ERROR);
  if (user.status !== "active") {
    throw new ApiError("FORBIDDEN", "This account is not allowed to sign in.");
  }

  const now = Date.now();
  if (user.lockedUntil && lockTime(user.lockedUntil) <= now) {
    user.failedLogins = 0;
    user.lockedUntil = null;
  }
  if (isAccountLocked(user.lockedUntil, now)) {
    throw new ApiError("RATE_LIMITED", "Too many failed logins. Try again in 15 minutes.");
  }

  if (!verifyPassword(parsed.password, user.passwordHash)) {
    Object.assign(user, failedLoginUpdate(user.failedLogins, now));
    await user.save();
    if (isAccountLocked(user.lockedUntil, now)) {
      throw new ApiError("RATE_LIMITED", "Too many failed logins. Try again in 15 minutes.");
    }
    throw new ApiError("UNAUTHORIZED", GENERIC_ERROR);
  }

  Object.assign(user, successfulLoginUpdate());
  await user.save();
  return user;
}
