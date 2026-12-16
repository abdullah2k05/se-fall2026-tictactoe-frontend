import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GET as callback } from "@/app/api/v1/auth/google/callback/route";
import { GET as start } from "@/app/api/v1/auth/google/start/route";
import {
  GoogleAuthError,
  STATE_COOKIE,
  buildGoogleAuthUrl,
  exchangeCodeForIdToken,
  googleRedirectUri,
  readGoogleIdToken,
  statesMatch,
  usernameBase,
  usernameCandidate,
} from "@/lib/auth/google";
import { googleErrorMessage } from "@/lib/auth/google-errors";
import { SESSION_COOKIE, readSessionToken } from "@/lib/auth/session";

vi.mock("next/server", () => ({ connection: async () => {} }));
vi.mock("@/lib/auth/google-login", () => ({
  findOrCreateGoogleUser: vi.fn(async () => ({
    userId: "u1",
    username: "aneeq",
    isGuest: false,
    role: "player",
  })),
}));

const clientId = "client-123.apps.googleusercontent.com";
const secret = "test-secret-with-enough-length";

function idToken(claims: Record<string, unknown> = {}) {
  const payload = {
    iss: "https://accounts.google.com",
    aud: clientId,
    sub: "g-1",
    exp: Math.floor(Date.now() / 1000) + 3600,
    email: "Aneeq@Example.com",
    email_verified: true,
    name: "Aneeq Zaman",
    picture: "https://example.com/a.png",
    ...claims,
  };
  return `x.${Buffer.from(JSON.stringify(payload)).toString("base64url")}.y`;
}

describe("readGoogleIdToken", () => {
  it("returns the profile of a valid token", () => {
    expect(readGoogleIdToken(idToken(), { clientId })).toEqual({
      googleId: "g-1",
      email: "aneeq@example.com",
      name: "Aneeq Zaman",
      picture: "https://example.com/a.png",
    });
  });

  it("accepts the other issuer spelling and email_verified as a string", () => {
    const token = idToken({ iss: "accounts.google.com", email_verified: "true" });
    expect(readGoogleIdToken(token, { clientId }).googleId).toBe("g-1");
  });

  it.each([
    ["wrong issuer", { iss: "https://evil.example" }],
    ["wrong audience", { aud: "someone-else" }],
    ["expired token", { exp: 1 }],
    ["missing subject", { sub: undefined }],
    ["bad email", { email: "not-an-email" }],
  ])("rejects %s", (_name, claims) => {
    expect(() => readGoogleIdToken(idToken(claims), { clientId })).toThrow(GoogleAuthError);
  });

  it("rejects an unverified email with its own code", () => {
    try {
      readGoogleIdToken(idToken({ email_verified: false }), { clientId });
      expect.unreachable();
    } catch (error) {
      expect((error as GoogleAuthError).code).toBe("EMAIL_NOT_VERIFIED");
    }
  });

  it("rejects text that is not a token", () => {
    expect(() => readGoogleIdToken("garbage", { clientId })).toThrow(GoogleAuthError);
  });
});

describe("state and URLs", () => {
  it("compares states and refuses missing ones", () => {
    expect(statesMatch("abc", "abc")).toBe(true);
    expect(statesMatch("abc", "abd")).toBe(false);
    expect(statesMatch("abc", "abcd")).toBe(false);
    expect(statesMatch(null, "abc")).toBe(false);
    expect(statesMatch("abc", null)).toBe(false);
  });

  it("builds the Google URL with the state and the callback address", () => {
    const url = new URL(
      buildGoogleAuthUrl({ clientId, redirectUri: "https://site.test/cb", state: "s1" }),
    );
    expect(url.origin + url.pathname).toBe("https://accounts.google.com/o/oauth2/v2/auth");
    expect(url.searchParams.get("client_id")).toBe(clientId);
    expect(url.searchParams.get("redirect_uri")).toBe("https://site.test/cb");
    expect(url.searchParams.get("state")).toBe("s1");
    expect(url.searchParams.get("scope")).toBe("openid email profile");
    expect(url.searchParams.get("response_type")).toBe("code");
  });

  it("uses the public address behind a proxy", () => {
    const req = new Request("http://internal:3000/api/v1/auth/google/start", {
      headers: {
        "x-forwarded-host": "se-project-staging.vercel.app",
        "x-forwarded-proto": "https",
      },
    });
    expect(googleRedirectUri(req)).toBe(
      "https://se-project-staging.vercel.app/api/v1/auth/google/callback",
    );
  });
});

describe("usernames", () => {
  it("makes a 3 to 20 character name from the Google name", () => {
    expect(usernameBase({ name: "Aneeq Zaman", email: "a@b.com" })).toBe("aneeq_zaman");
    expect(
      usernameBase({ name: "Muhammad Aneeq-uz-Zaman Long", email: "a@b.com" }).length,
    ).toBeLessThanOrEqual(14);
  });

  it("falls back to the email name, then to 'player'", () => {
    expect(usernameBase({ name: "李", email: "cool.kid@b.com" })).toBe("coolkid");
    expect(usernameBase({ name: null, email: "x@b.com" })).toBe("player");
  });

  it("adds digits for later attempts and stays within 20 characters", () => {
    expect(usernameCandidate("aneeq", 0)).toBe("aneeq");
    expect(usernameCandidate("aneeq", 1)).toMatch(/^aneeq\d{3}$/);
    expect(usernameCandidate("a".repeat(20), 3).length).toBe(20);
  });

  it("pads small random numbers so the digit count is always the same", () => {
    const random = vi.spyOn(Math, "random").mockReturnValue(0.001);
    try {
      expect(usernameCandidate("aneeq", 1)).toBe("aneeq001");
      expect(usernameCandidate("aneeq", 2)).toBe("aneeq0010");
    } finally {
      random.mockRestore();
    }
  });
});

describe("exchangeCodeForIdToken", () => {
  const options = { code: "c", clientId, clientSecret: "s", redirectUri: "https://site.test/cb" };

  it("posts the code and returns the id_token", async () => {
    const fetchFn = vi.fn(async () => Response.json({ id_token: "tok" }));
    await expect(exchangeCodeForIdToken({ ...options, fetchFn })).resolves.toBe("tok");
    const [url, init] = fetchFn.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://oauth2.googleapis.com/token");
    expect(String(init.body)).toContain("grant_type=authorization_code");
  });

  it("fails when Google refuses or sends no token", async () => {
    const refused = vi.fn(async () => new Response("no", { status: 400 }));
    await expect(exchangeCodeForIdToken({ ...options, fetchFn: refused })).rejects.toThrow(
      GoogleAuthError,
    );
    const empty = vi.fn(async () => Response.json({}));
    await expect(exchangeCodeForIdToken({ ...options, fetchFn: empty })).rejects.toThrow(
      GoogleAuthError,
    );
  });
});

describe("GET /api/v1/auth/google/start", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("redirects to Google and remembers the state in a cookie", async () => {
    vi.stubEnv("NEXT_PUBLIC_GOOGLE_CLIENT_ID", clientId);
    vi.stubEnv("GOOGLE_CLIENT_SECRET", "s");
    const res = await start(new Request("https://site.test/api/v1/auth/google/start"));
    expect(res.status).toBe(302);
    const location = new URL(res.headers.get("location")!);
    expect(location.host).toBe("accounts.google.com");
    const cookie = res.headers.get("set-cookie")!;
    expect(cookie).toContain("HttpOnly");
    expect(cookie).toContain(`${STATE_COOKIE}=${location.searchParams.get("state")}`);
  });

  it("goes back to /login when Google is not set up", async () => {
    vi.stubEnv("NEXT_PUBLIC_GOOGLE_CLIENT_ID", "");
    const res = await start(new Request("https://site.test/api/v1/auth/google/start"));
    expect(res.headers.get("location")).toBe("https://site.test/login?error=NOT_CONFIGURED");
  });
});

describe("GET /api/v1/auth/google/callback", () => {
  beforeEach(() => {
    vi.stubEnv("NEXT_PUBLIC_GOOGLE_CLIENT_ID", clientId);
    vi.stubEnv("GOOGLE_CLIENT_SECRET", "s");
    vi.stubEnv("SESSION_SECRET", secret);
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  const call = (query: string, cookie = `${STATE_COOKIE}=good`) =>
    callback(
      new Request(`https://site.test/api/v1/auth/google/callback?${query}`, {
        headers: cookie ? { cookie } : {},
      }),
    );

  it("logs the player in with a normal session cookie and goes to /play", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => Response.json({ id_token: idToken() })),
    );
    const res = await call("code=abc&state=good");

    expect(res.headers.get("location")).toBe("https://site.test/play");
    const cookies = res.headers.getSetCookie();
    const login = cookies.find((c) => c.startsWith(`${SESSION_COOKIE}=`))!;
    const token = decodeURIComponent(login.split(";")[0].split("=").slice(1).join("="));
    expect(readSessionToken(token)).toEqual({
      userId: "u1",
      username: "aneeq",
      isGuest: false,
      role: "player",
    });
    expect(cookies.some((c) => c.startsWith(`${STATE_COOKIE}=;`))).toBe(true);
  });

  it.each([
    ["the state does not match", "code=abc&state=bad", `${STATE_COOKIE}=good`, "STATE_MISMATCH"],
    ["there is no state cookie", "code=abc&state=good", "", "STATE_MISMATCH"],
    ["the player cancels", "error=access_denied", `${STATE_COOKIE}=good`, "ACCESS_DENIED"],
    ["there is no code", "state=good", `${STATE_COOKIE}=good`, "TOKEN_EXCHANGE_FAILED"],
  ])("goes back to /login when %s", async (_name, query, cookie, code) => {
    const res = await call(query, cookie);
    expect(res.headers.get("location")).toBe(`https://site.test/login?error=${code}`);
    expect(res.headers.getSetCookie().some((c) => c.startsWith(`${SESSION_COOKIE}=`))).toBe(false);
  });

  it("goes back to /login when Google sends a token for another app", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => Response.json({ id_token: idToken({ aud: "other" }) })),
    );
    const res = await call("code=abc&state=good");
    expect(res.headers.get("location")).toBe("https://site.test/login?error=INVALID_ID_TOKEN");
  });
});

describe("error messages", () => {
  it("explains known codes, hides unknown ones behind a generic message, and says nothing without an error", () => {
    expect(googleErrorMessage("ACCESS_DENIED")).toMatch(/cancelled/);
    expect(googleErrorMessage("whatever")).toMatch(/went wrong/);
    expect(googleErrorMessage(null)).toBeNull();
  });
});
