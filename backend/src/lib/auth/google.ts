import { randomBytes, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import type { GoogleErrorCode } from "./google-errors";

/**
 * Google sign-in with OAuth 2.0 / OpenID Connect (authorization code flow), REQ-ACC-1, REQ-ACC-2.
 * No library: the flow is two requests to Google. The pure parts live here so they can be unit tested.
 */
export const GOOGLE_AUTH_URL = "https://accounts.google.com/o/oauth2/v2/auth";
export const GOOGLE_TOKEN_URL = "https://oauth2.googleapis.com/token";
export const GOOGLE_ISSUERS = ["https://accounts.google.com", "accounts.google.com"];
export const GOOGLE_CALLBACK_PATH = "/api/v1/auth/google/callback";
export const STATE_COOKIE = "ttt_oauth_state";
export const STATE_MAX_AGE_SECONDS = 600;

export class GoogleAuthError extends Error {
  constructor(
    readonly code: GoogleErrorCode,
    message?: string,
  ) {
    super(message ?? code);
    this.name = "GoogleAuthError";
  }
}

/** Random value that ties the callback to the browser that started the sign-in (CSRF protection). */
export function createState(): string {
  return randomBytes(16).toString("base64url");
}

export function statesMatch(expected: string | null, actual: string | null): boolean {
  if (!expected || !actual) return false;
  const a = Buffer.from(expected);
  const b = Buffer.from(actual);
  return a.length === b.length && timingSafeEqual(a, b);
}

/** The site address as the browser sees it, also behind Vercel's proxy. */
export function publicOrigin(req: Request): string {
  const url = new URL(req.url);
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host") ?? url.host;
  const proto =
    req.headers.get("x-forwarded-proto")?.split(",")[0]?.trim() ?? url.protocol.slice(0, -1);
  return `${proto}://${host}`;
}

/** Must be listed under "Authorized redirect URIs" in Google Cloud for every site address. */
export function googleRedirectUri(req: Request): string {
  return publicOrigin(req) + GOOGLE_CALLBACK_PATH;
}

export function buildGoogleAuthUrl(options: {
  clientId: string;
  redirectUri: string;
  state: string;
}): string {
  const url = new URL(GOOGLE_AUTH_URL);
  url.search = new URLSearchParams({
    client_id: options.clientId,
    redirect_uri: options.redirectUri,
    response_type: "code",
    scope: "openid email profile",
    state: options.state,
    prompt: "select_account",
  }).toString();
  return url.toString();
}

/** Swaps the code from Google for an ID token. */
export async function exchangeCodeForIdToken(options: {
  code: string;
  clientId: string;
  clientSecret: string;
  redirectUri: string;
  fetchFn?: typeof fetch;
}): Promise<string> {
  const res = await (options.fetchFn ?? fetch)(GOOGLE_TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code: options.code,
      client_id: options.clientId,
      client_secret: options.clientSecret,
      redirect_uri: options.redirectUri,
      grant_type: "authorization_code",
    }),
  });
  if (!res.ok) throw new GoogleAuthError("TOKEN_EXCHANGE_FAILED", `Google answered ${res.status}`);

  const body = z
    .object({ id_token: z.string().min(1) })
    .safeParse(await res.json().catch(() => null));
  if (!body.success)
    throw new GoogleAuthError("TOKEN_EXCHANGE_FAILED", "No id_token in the answer");
  return body.data.id_token;
}

const idTokenSchema = z.object({
  iss: z.string(),
  aud: z.string(),
  sub: z.string().min(1),
  exp: z.number(),
  email: z.string().email(),
  email_verified: z.union([z.boolean(), z.literal("true"), z.literal("false")]),
  name: z.string().optional(),
  picture: z.string().url().optional(),
});

export type GoogleProfile = {
  googleId: string;
  email: string;
  name: string | null;
  picture: string | null;
};

/**
 * Checks the ID token (issuer, audience, expiry, verified email) and returns the profile.
 * The signature is not checked: the token was received straight from Google's token endpoint
 * over TLS, which OpenID Connect Core (3.1.3.7) accepts instead of a signature check.
 */
export function readGoogleIdToken(
  idToken: string,
  options: { clientId: string; now?: number },
): GoogleProfile {
  let payload: unknown;
  try {
    payload = JSON.parse(Buffer.from(idToken.split(".")[1] ?? "", "base64url").toString());
  } catch {
    throw new GoogleAuthError("INVALID_ID_TOKEN", "Token is not readable");
  }

  const parsed = idTokenSchema.safeParse(payload);
  if (!parsed.success) throw new GoogleAuthError("INVALID_ID_TOKEN", "Token has the wrong shape");
  const token = parsed.data;

  if (!GOOGLE_ISSUERS.includes(token.iss))
    throw new GoogleAuthError("INVALID_ID_TOKEN", "Wrong issuer");
  if (token.aud !== options.clientId)
    throw new GoogleAuthError("INVALID_ID_TOKEN", "Wrong audience");
  if (token.exp * 1000 <= (options.now ?? Date.now())) {
    throw new GoogleAuthError("INVALID_ID_TOKEN", "Token expired");
  }
  if (token.email_verified !== true && token.email_verified !== "true") {
    throw new GoogleAuthError("EMAIL_NOT_VERIFIED");
  }

  return {
    googleId: token.sub,
    email: token.email.toLowerCase(),
    name: token.name?.trim() || null,
    picture: token.picture ?? null,
  };
}

/** A username (3 to 20 letters, digits or underscores) from the Google name, or the email name. */
export function usernameBase(profile: Pick<GoogleProfile, "name" | "email">): string {
  const clean = (text: string) =>
    text
      .normalize("NFKD")
      .replace(/[^\w ]/g, "")
      .trim()
      .replace(/\s+/g, "_")
      .toLowerCase()
      .slice(0, 14);
  for (const candidate of [profile.name ?? "", profile.email.split("@")[0] ?? ""]) {
    const base = clean(candidate);
    if (base.length >= 3) return base;
  }
  return "player";
}

/** `base`, then `base` plus random digits, kept within 20 characters. */
export function usernameCandidate(base: string, attempt: number): string {
  if (attempt === 0) return base;
  const length = 2 + Math.min(attempt, 4);
  const digits = String(Math.floor(Math.random() * 10 ** length)).padStart(length, "0");
  return (base.slice(0, 20 - digits.length) + digits).slice(0, 20);
}
