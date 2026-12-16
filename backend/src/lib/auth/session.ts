import { createHmac, timingSafeEqual } from "node:crypto";
import type { HydratedDocument } from "mongoose";
import { cookies } from "next/headers";
import { connection } from "next/server";
import { z } from "zod";
import { ApiError } from "@/lib/api/errors";
import { connectToDatabase } from "@/lib/db/mongodb";
import { User, type UserDoc } from "@/models/User";
import { shouldDemoteAdmin } from "./super-admin";

/** Only admin@gmail.com (the configured super admin) may keep the admin role; see super-admin.ts. */
async function enforceSingleSuperAdmin(user: HydratedDocument<UserDoc>): Promise<void> {
  if (!shouldDemoteAdmin(user)) return;
  user.role = "organizer";
  await user.save();
}

/**
 * Who is making a request: a registered player or a guest (REQ-ACC-*, REQ-GUEST-*).
 *
 * The login cookie holds `<payload>.<signature>`: the payload is base64url JSON and the signature
 * is an HMAC-SHA256 of it made with SESSION_SECRET. Login and guest endpoints create the cookie
 * with `createSessionToken`; every other route reads it with `getSession` or `requireSession`.
 */
export const SESSION_COOKIE = "ttt_session";
export const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 7;

export const sessionSchema = z.object({
  userId: z.string().min(1),
  username: z.string().min(1),
  isGuest: z.boolean(),
  role: z.enum(["player", "organizer", "admin"]),
});

export type Session = z.infer<typeof sessionSchema>;

const payloadSchema = sessionSchema.extend({ exp: z.number() });

type TokenOptions = { secret?: string; now?: number };

function getSecret(secret?: string): string | undefined {
  const value = secret ?? process.env.SESSION_SECRET;
  return value && value.length > 0 ? value : undefined;
}

function sign(payload: string, secret: string): string {
  return createHmac("sha256", secret).update(payload).digest("base64url");
}

/** Builds the signed cookie value. Throws if SESSION_SECRET is not set. */
export function createSessionToken(
  session: Session,
  options: TokenOptions & { maxAgeSeconds?: number } = {},
): string {
  const secret = getSecret(options.secret);
  if (!secret) throw new Error("SESSION_SECRET is not set.");
  const now = options.now ?? Date.now();
  const exp = now + (options.maxAgeSeconds ?? SESSION_MAX_AGE_SECONDS) * 1000;
  const payload = Buffer.from(JSON.stringify({ ...session, exp })).toString("base64url");
  return `${payload}.${sign(payload, secret)}`;
}

/** Returns the session in a cookie value, or null if it is missing, forged, malformed or expired. */
export function readSessionToken(token: string, options: TokenOptions = {}): Session | null {
  const secret = getSecret(options.secret);
  if (!secret) return null;

  const [payload, signature, ...rest] = token.split(".");
  if (!payload || !signature || rest.length > 0) return null;

  const expected = Buffer.from(sign(payload, secret));
  const actual = Buffer.from(signature);
  if (expected.length !== actual.length || !timingSafeEqual(expected, actual)) return null;

  try {
    const parsed = payloadSchema.safeParse(
      JSON.parse(Buffer.from(payload, "base64url").toString()),
    );
    if (!parsed.success || parsed.data.exp <= (options.now ?? Date.now())) return null;
    return sessionSchema.parse(parsed.data);
  } catch {
    return null;
  }
}

function readCookie(header: string | null, name: string): string | null {
  if (!header) return null;
  for (const part of header.split(";")) {
    const index = part.indexOf("=");
    if (index === -1 || part.slice(0, index).trim() !== name) continue;
    try {
      return decodeURIComponent(part.slice(index + 1).trim());
    } catch {
      return null;
    }
  }
  return null;
}

/** The logged-in player or guest making this request, or null (REQ-GUEST-1, REQ-ACC-2). */
export function getSession(req: Request, options: TokenOptions = {}): Session | null {
  const token = readCookie(req.headers.get("cookie"), SESSION_COOKIE);
  return token ? readSessionToken(token, options) : null;
}

/** Like `getSession`, but answers the request with 401 UNAUTHORIZED when nobody is logged in. */
export function requireSession(req: Request, options: TokenOptions = {}): Session {
  const session = getSession(req, options);
  if (!session) throw new ApiError("UNAUTHORIZED");
  return session;
}

/** Starts a session for a user and writes the signed login cookie. */
export async function createSession(userId: string): Promise<Session> {
  await connectToDatabase();
  const user = await User.findById(userId);
  if (!user || user.status !== "active") {
    throw new ApiError(user ? "FORBIDDEN" : "UNAUTHORIZED");
  }
  await enforceSingleSuperAdmin(user);

  const session: Session = {
    userId: user._id.toString(),
    username: user.username,
    isGuest: user.isGuest,
    role: user.role,
  };
  const store = await cookies();
  store.set(SESSION_COOKIE, createSessionToken(session), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_MAX_AGE_SECONDS,
  });
  return session;
}

/** Ends the current session by clearing the login cookie. */
export async function clearSession(): Promise<void> {
  const store = await cookies();
  store.delete(SESSION_COOKIE);
}

/** The current logged-in user document, or null. Suspended/banned users count as logged out. */
export async function getCurrentUser(): Promise<HydratedDocument<UserDoc> | null> {
  // The token check reads the clock; this marks the caller as request-time so Next.js does not
  // try to prerender it (Cache Components, "blocking-prerender-current-time").
  await connection();
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  const session = token ? readSessionToken(token) : null;
  if (!session) return null;

  await connectToDatabase();
  const user = await User.findById(session.userId);
  if (!user || user.status !== "active") return null;
  await enforceSingleSuperAdmin(user);
  return user;
}

/**
 * The logged-in user's id from the signed session cookie, without a database read. For frequent,
 * read-only calls such as polling a game; anything that changes data uses `requireUser`, which
 * also checks that the account is still active.
 */
export async function requireSessionUserId(): Promise<string> {
  await connection();
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  const session = token ? readSessionToken(token) : null;
  if (!session) throw new ApiError("UNAUTHORIZED");
  return session.userId;
}

/** Like `getCurrentUser`, but throws 401 UNAUTHORIZED when nobody is logged in. */
export async function requireUser(): Promise<HydratedDocument<UserDoc>> {
  const user = await getCurrentUser();
  if (!user) throw new ApiError("UNAUTHORIZED");
  return user;
}

/** Like `requireUser`, but throws 403 FORBIDDEN unless the user is an organizer or the super admin. */
export async function requireOrganizer(): Promise<HydratedDocument<UserDoc>> {
  const user = await requireUser();
  if (user.role !== "organizer" && user.role !== "admin") throw new ApiError("FORBIDDEN");
  return user;
}

/** Like `requireUser`, but throws 403 FORBIDDEN for everyone except the super admin. */
export async function requireAdmin(): Promise<HydratedDocument<UserDoc>> {
  const user = await requireUser();
  if (user.role !== "admin") throw new ApiError("FORBIDDEN");
  return user;
}
