import { createHash, randomInt, timingSafeEqual } from "node:crypto";
import { Types, isValidObjectId } from "mongoose";
import { ApiError } from "@/lib/api/errors";
import { verifyPassword } from "@/lib/auth/password";
import { createSession } from "@/lib/auth/session";
import { connectToDatabase } from "@/lib/db/mongodb";
import { sendEmail } from "@/lib/email";
import { toPublicUser, type PublicUser } from "@/lib/users/public";
import { TwoFactorChallenge } from "@/models/TwoFactorChallenge";
import { User } from "@/models/User";

/**
 * Codes sent by email (NFR-2). Signing up with a password always needs one: the new account is
 * logged in only after it enters the code sent to its email, which proves the address is real.
 * Until then a password login sends a new sign-up code instead of logging in. After sign-up, a
 * code at login is optional: only users who turn two-factor login on get one. A code must be
 * entered within 10 minutes, with at most 5 tries.
 * The code rules are pure functions; the rest loads and saves challenges.
 */
export const CODE_LENGTH = 6;
export const CODE_TTL_MS = 10 * 60_000;
export const MAX_CODE_ATTEMPTS = 5;

/** A random 6-digit code, with leading zeros kept. */
export function generateCode(random: (max: number) => number = randomInt): string {
  return String(random(10 ** CODE_LENGTH)).padStart(CODE_LENGTH, "0");
}

/** Only this hash is stored, never the code itself. */
export function hashCode(code: string): string {
  return createHash("sha256").update(code.trim()).digest("hex");
}

export type ChallengeState = { codeHash: string; expiresAt: Date; attempts: number };
export type CodeCheck =
  { ok: true } | { ok: false; reason: "EXPIRED" | "TOO_MANY_ATTEMPTS" | "WRONG_CODE" };

/** Pure: whether `code` unlocks the challenge at `now`. */
export function checkCode(challenge: ChallengeState, code: string, now: Date): CodeCheck {
  if (now.getTime() > challenge.expiresAt.getTime()) return { ok: false, reason: "EXPIRED" };
  if (challenge.attempts >= MAX_CODE_ATTEMPTS) return { ok: false, reason: "TOO_MANY_ATTEMPTS" };
  const expected = Buffer.from(challenge.codeHash, "hex");
  const actual = Buffer.from(hashCode(code), "hex");
  const same = expected.length === actual.length && timingSafeEqual(expected, actual);
  return same ? { ok: true } : { ok: false, reason: "WRONG_CODE" };
}

export const CODE_MESSAGES = {
  EXPIRED: "This code has expired. Log in again to get a new one.",
  TOO_MANY_ATTEMPTS: "Too many wrong codes. Log in again to get a new one.",
  WRONG_CODE: "That code is not right. Check the email and try again.",
} as const;

export type TwoFactorStart = { twoFactorRequired: true; challengeId: string; email: string };

/** Hides most of the address: "aneeq@example.com" becomes "a***q@example.com". */
export function maskEmail(email: string): string {
  const [name, domain] = email.split("@");
  if (!domain || !name) return email;
  const shown = name.length <= 2 ? name[0] : `${name[0]}***${name[name.length - 1]}`;
  return `${shown}@${domain}`;
}

type TwoFactorUser = { _id: { toString(): string }; email?: string | null; username: string };

/** Why the code is sent: a new account confirms its email, an existing one logs in. */
export type CodePurpose = "signup" | "login";

/** Pure: the email that carries the code. */
export function codeEmail(username: string, code: string, purpose: CodePurpose) {
  if (purpose === "signup") {
    return {
      subject: `Your Tic Tac Toe sign-up code: ${code}`,
      text: `Hi ${username},\n\nWelcome to Tic Tac Toe. Your code to finish signing up is ${code}. It expires in 10 minutes.\n\nIf you did not sign up, ignore this email.`,
    };
  }
  return {
    subject: `Your Tic Tac Toe login code: ${code}`,
    text: `Hi ${username},\n\nYour login code is ${code}. It expires in 10 minutes.\n\nIf you did not try to log in, change your password.`,
  };
}

/**
 * Pure: which code a correct password login needs. A new account that never entered its sign-up
 * code gets a new one; accounts made before this rule have no `emailVerified` and count as checked.
 */
export function codeNeededAtLogin(user: {
  emailVerified?: boolean | null;
  twoFactorEnabled?: boolean | null;
}): CodePurpose | null {
  if (user.emailVerified === false) return "signup";
  return user.twoFactorEnabled ? "login" : null;
}

/** Creates a challenge, emails the code and tells the client to ask for it. */
export async function startTwoFactorLogin(
  user: TwoFactorUser,
  purpose: CodePurpose = "login",
  now: Date = new Date(),
): Promise<TwoFactorStart> {
  if (!user.email) throw new ApiError("CONFLICT", "This account has no email for the login code.");
  await connectToDatabase();

  const code = generateCode();
  const challenge = await TwoFactorChallenge.create({
    user: new Types.ObjectId(user._id.toString()),
    codeHash: hashCode(code),
    expiresAt: new Date(now.getTime() + CODE_TTL_MS),
  });

  await sendEmail({ to: user.email, ...codeEmail(user.username, code, purpose) });

  return {
    twoFactorRequired: true,
    challengeId: challenge._id.toString(),
    email: maskEmail(user.email),
  };
}

/** POST /auth/2fa/verify: checks the code, then logs the user in. */
export async function verifyTwoFactorLogin(
  challengeId: string,
  code: string,
  now: Date = new Date(),
): Promise<PublicUser> {
  if (!isValidObjectId(challengeId)) throw new ApiError("NOT_FOUND", CODE_MESSAGES.EXPIRED);
  await connectToDatabase();

  const challenge = await TwoFactorChallenge.findById(challengeId);
  if (!challenge) throw new ApiError("NOT_FOUND", CODE_MESSAGES.EXPIRED);

  const check = checkCode(
    { codeHash: challenge.codeHash, expiresAt: challenge.expiresAt, attempts: challenge.attempts },
    code,
    now,
  );
  if (!check.ok) {
    if (check.reason === "WRONG_CODE") {
      await TwoFactorChallenge.updateOne({ _id: challenge._id }, { $inc: { attempts: 1 } });
    } else {
      await TwoFactorChallenge.deleteOne({ _id: challenge._id });
    }
    throw new ApiError(
      check.reason === "TOO_MANY_ATTEMPTS" ? "RATE_LIMITED" : "UNAUTHORIZED",
      CODE_MESSAGES[check.reason],
    );
  }

  // Delete first, so the same code can never be used twice.
  const used = await TwoFactorChallenge.findOneAndDelete({ _id: challenge._id });
  if (!used) throw new ApiError("NOT_FOUND", CODE_MESSAGES.EXPIRED);

  const user = await User.findById(challenge.user);
  if (!user || user.status !== "active") {
    throw new ApiError("FORBIDDEN", "This account is not allowed to sign in.");
  }
  // The code reached the inbox, so a new account's email is now confirmed.
  if (user.emailVerified === false) {
    await User.updateOne({ _id: user._id }, { $set: { emailVerified: true } });
  }
  await createSession(user._id.toString());
  return toPublicUser(user);
}

/** POST /auth/2fa: turns two-factor login on or off after checking the password. */
export async function setTwoFactor(
  userId: string,
  enabled: boolean,
  password: string,
): Promise<{ twoFactorEnabled: boolean }> {
  await connectToDatabase();
  const user = await User.findById(userId).select("+passwordHash");
  if (!user || user.isGuest) {
    throw new ApiError("FORBIDDEN", "Register an account to use two-factor login.");
  }
  if (!user.passwordHash) {
    throw new ApiError("CONFLICT", "Your account signs in with Google, which has its own 2FA.");
  }
  if (!verifyPassword(password, user.passwordHash)) {
    throw new ApiError("UNAUTHORIZED", "The password is not right.");
  }
  if (enabled && !user.email) {
    throw new ApiError("CONFLICT", "Add an email address first; the code is sent there.");
  }
  user.twoFactorEnabled = enabled;
  await user.save();
  return { twoFactorEnabled: enabled };
}
