import { SESSION_COOKIE, SESSION_MAX_AGE_SECONDS } from "./session";

type CookieOptions = { maxAgeSeconds: number; secure?: boolean };

/** A Set-Cookie header value. Cookies are HttpOnly, SameSite=Lax and Secure in production. */
export function serializeCookie(name: string, value: string, options: CookieOptions): string {
  const secure = options.secure ?? process.env.NODE_ENV === "production";
  return [
    `${name}=${encodeURIComponent(value)}`,
    "Path=/",
    `Max-Age=${options.maxAgeSeconds}`,
    "HttpOnly",
    "SameSite=Lax",
    ...(secure ? ["Secure"] : []),
  ].join("; ");
}

export function clearCookie(name: string): string {
  return serializeCookie(name, "", { maxAgeSeconds: 0 });
}

/** The login cookie that `getSession` reads. */
export function sessionCookie(token: string): string {
  return serializeCookie(SESSION_COOKIE, token, { maxAgeSeconds: SESSION_MAX_AGE_SECONDS });
}
