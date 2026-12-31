import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

/**
 * Password gate for the staging site.
 * It only turns on when STAGING_PASSWORD is set, so local development and production are not
 * affected. The browser asks for a password (any user name works) using HTTP Basic auth.
 * The password lives in the Vercel environment variables, never in the code.
 */
function passwordMatches(header: string | null, password: string): boolean {
  if (!header?.startsWith("Basic ")) return false;
  let decoded: string;
  try {
    decoded = atob(header.slice(6));
  } catch {
    return false;
  }
  const given = decoded.slice(decoded.indexOf(":") + 1);
  if (given.length !== password.length) return false;
  let diff = 0;
  for (let i = 0; i < given.length; i++) diff |= given.charCodeAt(i) ^ password.charCodeAt(i);
  return diff === 0;
}

export function proxy(request: NextRequest) {
  const password = process.env.STAGING_PASSWORD;
  if (!password) return NextResponse.next();

  if (passwordMatches(request.headers.get("authorization"), password)) {
    return NextResponse.next();
  }
  return new NextResponse("Password required.", {
    status: 401,
    headers: { "WWW-Authenticate": 'Basic realm="Staging", charset="UTF-8"' },
  });
}

export const config = {
  matcher: "/((?!_next/static|_next/image|favicon.ico).*)",
};
