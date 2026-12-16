import { describe, expect, it } from "vitest";
import {
  RESET_TTL_MS,
  createResetToken,
  hashResetToken,
  isResetUsable,
  resetLink,
} from "@/lib/auth/password-reset";
import { forgotPasswordSchema, resetPasswordSchema } from "@/lib/auth/schemas";

const now = new Date("2026-12-01T10:00:00Z");

describe("reset tokens", () => {
  it("are long, URL-safe and stored only as a hash", () => {
    const { token, tokenHash } = createResetToken();
    expect(token).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(tokenHash).toBe(hashResetToken(token));
    expect(tokenHash).toMatch(/^[0-9a-f]{64}$/);
    expect(createResetToken().token).not.toBe(token);
  });

  it("work once and only before they expire", () => {
    const fresh = { expiresAt: new Date(now.getTime() + RESET_TTL_MS), usedAt: null };
    expect(isResetUsable(fresh, now)).toBe(true);
    expect(isResetUsable({ ...fresh, usedAt: now }, now)).toBe(false);
    expect(isResetUsable({ expiresAt: now, usedAt: null }, now)).toBe(false);
    expect(isResetUsable(null, now)).toBe(false);
  });

  it("go into a link to the reset page", () => {
    expect(resetLink("https://site.test/", "a-b_c")).toBe(
      "https://site.test/reset-password?token=a-b_c",
    );
  });
});

describe("request bodies", () => {
  it("need a valid email to ask for a link", () => {
    expect(forgotPasswordSchema.safeParse({ email: "a@b.com" }).success).toBe(true);
    expect(forgotPasswordSchema.safeParse({ email: "nope" }).success).toBe(false);
  });

  it("need the token and a new password of at least 8 characters", () => {
    const token = "x".repeat(43);
    expect(resetPasswordSchema.safeParse({ token, password: "12345678" }).success).toBe(true);
    expect(resetPasswordSchema.safeParse({ token, password: "short" }).success).toBe(false);
    expect(resetPasswordSchema.safeParse({ token: "x", password: "12345678" }).success).toBe(false);
  });
});
