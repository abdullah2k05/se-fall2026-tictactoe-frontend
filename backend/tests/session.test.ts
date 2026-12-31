import { afterEach, describe, expect, it, vi } from "vitest";
import {
  SESSION_COOKIE,
  createSessionToken,
  getSession,
  readSessionToken,
  requireSession,
  type Session,
} from "@/lib/auth/session";
import { ApiError } from "@/lib/api/errors";

const secret = "test-secret-with-enough-length";
const player: Session = { userId: "u1", username: "aneeq", isGuest: false, role: "player" };
const guest: Session = { userId: "g1", username: "guest-42", isGuest: true, role: "player" };

const requestWith = (cookie?: string) =>
  new Request("http://localhost/api/v1/x", { headers: cookie ? { cookie } : {} });

afterEach(() => vi.unstubAllEnvs());

describe("session token", () => {
  it("round-trips a player and a guest", () => {
    expect(readSessionToken(createSessionToken(player, { secret }), { secret })).toEqual(player);
    expect(readSessionToken(createSessionToken(guest, { secret }), { secret })).toEqual(guest);
  });

  it("rejects a token signed with another secret", () => {
    const token = createSessionToken(player, { secret });
    expect(readSessionToken(token, { secret: "another-secret-entirely" })).toBeNull();
  });

  it("rejects a token whose payload was changed", () => {
    const [, signature] = createSessionToken(player, { secret }).split(".");
    const forged = Buffer.from(JSON.stringify({ ...player, role: "admin", exp: 9e15 })).toString(
      "base64url",
    );
    expect(readSessionToken(`${forged}.${signature}`, { secret })).toBeNull();
  });

  it("rejects an expired token", () => {
    const token = createSessionToken(player, { secret, now: 0, maxAgeSeconds: 60 });
    expect(readSessionToken(token, { secret, now: 59_000 })).toEqual(player);
    expect(readSessionToken(token, { secret, now: 60_000 })).toBeNull();
  });

  it("rejects malformed tokens", () => {
    for (const token of ["", "abc", "a.b.c", "!!!.???"]) {
      expect(readSessionToken(token, { secret })).toBeNull();
    }
  });

  it("cannot be created or read without a secret", () => {
    vi.stubEnv("SESSION_SECRET", "");
    expect(() => createSessionToken(player)).toThrow("SESSION_SECRET");
    expect(readSessionToken(createSessionToken(player, { secret }))).toBeNull();
  });
});

describe("getSession / requireSession", () => {
  const token = createSessionToken(player, { secret });

  it("reads the session from the cookie header", () => {
    const req = requestWith(`theme=dark; ${SESSION_COOKIE}=${encodeURIComponent(token)}`);
    expect(getSession(req, { secret })).toEqual(player);
  });

  it("uses SESSION_SECRET from the environment", () => {
    vi.stubEnv("SESSION_SECRET", secret);
    expect(getSession(requestWith(`${SESSION_COOKIE}=${token}`))).toEqual(player);
  });

  it("returns null without a cookie, with another cookie or with a bad cookie", () => {
    expect(getSession(requestWith(), { secret })).toBeNull();
    expect(getSession(requestWith("theme=dark"), { secret })).toBeNull();
    expect(getSession(requestWith(`${SESSION_COOKIE}=garbage`), { secret })).toBeNull();
    expect(getSession(requestWith(`${SESSION_COOKIE}=%E0%A4%A`), { secret })).toBeNull();
  });

  it("requireSession throws 401 when nobody is logged in", () => {
    expect(() => requireSession(requestWith(), { secret })).toThrow(ApiError);
    try {
      requireSession(requestWith(), { secret });
    } catch (error) {
      expect((error as ApiError).status).toBe(401);
    }
    expect(requireSession(requestWith(`${SESSION_COOKIE}=${token}`), { secret })).toEqual(player);
  });
});
