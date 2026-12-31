import { describe, expect, it } from "vitest";
import {
  CODE_TTL_MS,
  MAX_CODE_ATTEMPTS,
  checkCode,
  codeEmail,
  codeNeededAtLogin,
  generateCode,
  hashCode,
  maskEmail,
} from "@/lib/auth/two-factor";
import { smtpConfig } from "@/lib/email";

const now = new Date("2026-12-01T10:00:00Z");
const challenge = (attempts = 0, expiresIn = CODE_TTL_MS) => ({
  codeHash: hashCode("042517"),
  expiresAt: new Date(now.getTime() + expiresIn),
  attempts,
});

describe("login codes", () => {
  it("are always 6 digits, keeping leading zeros", () => {
    expect(generateCode(() => 7)).toBe("000007");
    expect(generateCode(() => 999_999)).toBe("999999");
    expect(generateCode()).toMatch(/^\d{6}$/);
  });

  it("are stored only as a SHA-256 hash", () => {
    expect(hashCode("123456")).toMatch(/^[0-9a-f]{64}$/);
    expect(hashCode("123456")).not.toContain("123456");
    expect(hashCode(" 123456 ")).toBe(hashCode("123456"));
  });

  it("accept the right code before it expires", () => {
    expect(checkCode(challenge(), "042517", now)).toEqual({ ok: true });
  });

  it("refuse a wrong code", () => {
    expect(checkCode(challenge(), "042518", now)).toEqual({ ok: false, reason: "WRONG_CODE" });
  });

  it("refuse even the right code after 10 minutes", () => {
    expect(checkCode(challenge(0, -1), "042517", now)).toEqual({ ok: false, reason: "EXPIRED" });
  });

  it("refuse even the right code after 5 wrong tries", () => {
    expect(checkCode(challenge(MAX_CODE_ATTEMPTS - 1), "042517", now).ok).toBe(true);
    expect(checkCode(challenge(MAX_CODE_ATTEMPTS), "042517", now)).toEqual({
      ok: false,
      reason: "TOO_MANY_ATTEMPTS",
    });
  });

  it("hide most of the email address on the code screen", () => {
    expect(maskEmail("aneeq@example.com")).toBe("a***q@example.com");
    expect(maskEmail("ab@example.com")).toBe("a@example.com");
  });
});

describe("sign-up codes (NFR-2)", () => {
  it("are needed at login until a new account enters its sign-up code", () => {
    expect(codeNeededAtLogin({ emailVerified: false })).toBe("signup");
    expect(codeNeededAtLogin({ emailVerified: false, twoFactorEnabled: true })).toBe("signup");
  });

  it("are not needed again after sign-up unless two-factor login is on", () => {
    expect(codeNeededAtLogin({ emailVerified: true })).toBeNull();
    expect(codeNeededAtLogin({ emailVerified: true, twoFactorEnabled: true })).toBe("login");
  });

  it("are not asked from accounts made before sign-up codes", () => {
    expect(codeNeededAtLogin({})).toBeNull();
    expect(codeNeededAtLogin({ emailVerified: null, twoFactorEnabled: true })).toBe("login");
  });

  it("say in the email whether they finish a sign-up or a login", () => {
    const signup = codeEmail("zam", "042517", "signup");
    expect(signup.subject).toContain("sign-up code: 042517");
    expect(signup.text).toContain("finish signing up is 042517");
    const login = codeEmail("zam", "042517", "login");
    expect(login.subject).toContain("login code: 042517");
  });
});

describe("SMTP settings", () => {
  it("are null until host, user and password are all set", () => {
    expect(smtpConfig({})).toBeNull();
    expect(smtpConfig({ SMTP_HOST: "smtp.gmail.com", SMTP_USER: "a@b.com" })).toBeNull();
  });

  it("default to port 465 and the user as sender, and drop spaces from app passwords", () => {
    expect(
      smtpConfig({ SMTP_HOST: "smtp.gmail.com", SMTP_USER: "a@b.com", SMTP_PASSWORD: "abcd efgh" }),
    ).toEqual({
      host: "smtp.gmail.com",
      port: 465,
      user: "a@b.com",
      pass: "abcdefgh",
      from: "Tic Tac Toe <a@b.com>",
    });
  });

  it("use SMTP_PORT and SMTP_FROM when given", () => {
    const config = smtpConfig({
      SMTP_HOST: "h",
      SMTP_USER: "u@b.com",
      SMTP_PASSWORD: "p",
      SMTP_PORT: "587",
      SMTP_FROM: "Group 07 <u@b.com>",
    });
    expect(config).toMatchObject({ port: 587, from: "Group 07 <u@b.com>" });
  });
});
