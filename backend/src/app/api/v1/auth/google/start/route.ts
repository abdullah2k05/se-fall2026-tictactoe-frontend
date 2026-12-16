import { connection } from "next/server";
import { clearCookie, serializeCookie } from "@/lib/auth/cookies";
import {
  STATE_COOKIE,
  STATE_MAX_AGE_SECONDS,
  buildGoogleAuthUrl,
  createState,
  googleRedirectUri,
  publicOrigin,
} from "@/lib/auth/google";

/**
 * GET /api/v1/auth/google/start: sends the browser to Google (REQ-ACC-1, REQ-ACC-2).
 * A random `state` is also kept in a short-lived cookie; the callback only continues when both match.
 */
export async function GET(req: Request) {
  await connection(); // always run per request, never prerender at build time
  const clientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;
  if (!clientId || !process.env.GOOGLE_CLIENT_SECRET) {
    return new Response(null, {
      status: 302,
      headers: {
        Location: `${publicOrigin(req)}/login?error=NOT_CONFIGURED`,
        "Set-Cookie": clearCookie(STATE_COOKIE),
      },
    });
  }

  const state = createState();
  return new Response(null, {
    status: 302,
    headers: {
      Location: buildGoogleAuthUrl({ clientId, redirectUri: googleRedirectUri(req), state }),
      "Set-Cookie": serializeCookie(STATE_COOKIE, state, { maxAgeSeconds: STATE_MAX_AGE_SECONDS }),
      "Cache-Control": "no-store",
    },
  });
}
