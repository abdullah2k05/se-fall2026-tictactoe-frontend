import { connection } from "next/server";
import { clearCookie, sessionCookie } from "@/lib/auth/cookies";
import {
  GoogleAuthError,
  STATE_COOKIE,
  exchangeCodeForIdToken,
  googleRedirectUri,
  publicOrigin,
  readGoogleIdToken,
  statesMatch,
} from "@/lib/auth/google";
import type { GoogleErrorCode } from "@/lib/auth/google-errors";
import { findOrCreateGoogleUser } from "@/lib/auth/google-login";
import { createSessionToken } from "@/lib/auth/session";

function readCookie(req: Request, name: string): string | null {
  for (const part of (req.headers.get("cookie") ?? "").split(";")) {
    const index = part.indexOf("=");
    if (index !== -1 && part.slice(0, index).trim() === name) {
      try {
        return decodeURIComponent(part.slice(index + 1).trim());
      } catch {
        return null;
      }
    }
  }
  return null;
}

function redirect(req: Request, path: string, cookies: string[]) {
  const headers = new Headers({ Location: publicOrigin(req) + path, "Cache-Control": "no-store" });
  for (const cookie of cookies) headers.append("Set-Cookie", cookie);
  return new Response(null, { status: 302, headers });
}

/**
 * GET /api/v1/auth/google/callback: Google sends the browser back here (REQ-ACC-1, REQ-ACC-2).
 * On success the player gets the same login cookie as a normal login and goes to /play.
 * On any problem the player goes back to /login with an error code that the page explains.
 */
export async function GET(req: Request) {
  await connection(); // always run per request, never prerender at build time
  const fail = (code: GoogleErrorCode) =>
    redirect(req, `/login?error=${code}`, [clearCookie(STATE_COOKIE)]);

  try {
    const url = new URL(req.url);
    if (url.searchParams.get("error")) return fail("ACCESS_DENIED");

    if (!statesMatch(readCookie(req, STATE_COOKIE), url.searchParams.get("state"))) {
      return fail("STATE_MISMATCH");
    }

    const clientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;
    const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
    const code = url.searchParams.get("code");
    if (!clientId || !clientSecret) return fail("NOT_CONFIGURED");
    if (!code) return fail("TOKEN_EXCHANGE_FAILED");

    const idToken = await exchangeCodeForIdToken({
      code,
      clientId,
      clientSecret,
      redirectUri: googleRedirectUri(req),
    });
    const profile = readGoogleIdToken(idToken, { clientId });
    const session = await findOrCreateGoogleUser(profile);

    return redirect(req, "/play", [
      sessionCookie(createSessionToken(session)),
      clearCookie(STATE_COOKIE),
    ]);
  } catch (error) {
    if (error instanceof GoogleAuthError) {
      console.warn("[auth/google] sign-in refused:", error.code, error.message);
      return fail(error.code);
    }
    console.error("[auth/google] unexpected error:", error);
    return fail("SERVER_ERROR");
  }
}
