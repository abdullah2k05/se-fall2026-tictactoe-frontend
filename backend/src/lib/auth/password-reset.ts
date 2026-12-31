import { createHash, randomBytes } from "node:crypto";
import { Types } from "mongoose";
import { ApiError } from "@/lib/api/errors";
import { hashPassword } from "@/lib/auth/password";
import { isReservedEmail } from "@/lib/auth/super-admin";
import { connectToDatabase } from "@/lib/db/mongodb";
import { sendEmail } from "@/lib/email";
import { PasswordReset } from "@/models/PasswordReset";
import { User } from "@/models/User";

/**
 * Password reset by email (REQ-ACC-5). The player asks for a link, gets a single-use link that
 * works for 30 minutes, and chooses a new password. The answer to "send me a link" is the same
 * whether or not the email exists, so nobody can find out which emails have accounts.
 */
export const RESET_TTL_MS = 30 * 60_000;
/** A new link for the same account is sent at most once a minute. */
export const RESEND_AFTER_MS = 60_000;
export const RESET_PATH = "/reset-password";

/** Only this hash is stored; the token itself is only in the email. */
export function hashResetToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

/** A random, URL-safe token (256 bits) and its hash. */
export function createResetToken(bytes: (n: number) => Buffer = randomBytes) {
  const token = bytes(32).toString("base64url");
  return { token, tokenHash: hashResetToken(token) };
}

/** Pure: whether a stored reset can still be used at `now`. */
export function isResetUsable(
  reset: { expiresAt: Date; usedAt?: Date | null } | null,
  now: Date,
): boolean {
  return Boolean(reset && !reset.usedAt && reset.expiresAt.getTime() > now.getTime());
}

export function resetLink(origin: string, token: string): string {
  return `${origin.replace(/\/$/, "")}${RESET_PATH}?token=${encodeURIComponent(token)}`;
}

/** POST /auth/password/forgot. Always answers the same way. */
export async function requestPasswordReset(
  email: string,
  origin: string,
  now: Date = new Date(),
): Promise<{ sent: true }> {
  // The super admin password comes from configuration; a reset link would go to a mailbox we do not own.
  if (isReservedEmail(email)) return { sent: true };
  await connectToDatabase();
  const user = await User.findOne({ email: email.trim().toLowerCase(), isGuest: { $ne: true } })
    .select("username email status")
    .lean<{ _id: Types.ObjectId; username: string; email: string; status?: string }>();
  if (!user || user.status !== "active") return { sent: true };

  const recent = await PasswordReset.exists({
    user: user._id,
    usedAt: null,
    createdAt: { $gt: new Date(now.getTime() - RESEND_AFTER_MS) },
  });
  if (recent) return { sent: true };

  // Only the newest link works.
  await PasswordReset.deleteMany({ user: user._id });
  const { token, tokenHash } = createResetToken();
  await PasswordReset.create({
    user: user._id,
    tokenHash,
    expiresAt: new Date(now.getTime() + RESET_TTL_MS),
  });

  const link = resetLink(origin, token);
  await sendEmail({
    to: user.email,
    subject: "Reset your Tic Tac Toe password",
    text: `Hi ${user.username},\n\nOpen this link to choose a new password. It works once and expires in 30 minutes:\n${link}\n\nIf you did not ask for this, you can ignore this email.`,
  });
  return { sent: true };
}

/** POST /auth/password/reset: sets the new password and spends the link. */
export async function resetPassword(
  token: string,
  password: string,
  now: Date = new Date(),
): Promise<{ reset: true }> {
  await connectToDatabase();
  // Marking the link as used in the same atomic step means it can only ever work once.
  const reset = await PasswordReset.findOneAndUpdate(
    { tokenHash: hashResetToken(token), usedAt: null, expiresAt: { $gt: now } },
    { $set: { usedAt: now } },
    { new: true },
  );
  if (!reset) {
    throw new ApiError(
      "NOT_FOUND",
      "This reset link is invalid or has expired. Ask for a new one.",
    );
  }

  const updated = await User.updateOne(
    { _id: reset.user },
    { $set: { passwordHash: hashPassword(password), failedLogins: 0, lockedUntil: null } },
  );
  if (updated.matchedCount === 0) throw new ApiError("NOT_FOUND", "The account no longer exists.");

  await PasswordReset.deleteMany({ user: reset.user });
  return { reset: true };
}
