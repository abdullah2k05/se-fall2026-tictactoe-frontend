import { describe, expect, it } from "vitest";
import { hashPassword, verifyPassword } from "@/lib/auth/password";

describe("password hashing", () => {
  it("stores scrypt with a random 16-byte salt and verifies the password", () => {
    const first = hashPassword("correct horse battery staple");
    const second = hashPassword("correct horse battery staple");

    expect(first).toMatch(/^scrypt\$[0-9a-f]{32}\$[0-9a-f]{128}$/);
    expect(second).toMatch(/^scrypt\$[0-9a-f]{32}\$[0-9a-f]{128}$/);
    expect(first).not.toBe(second);
    expect(verifyPassword("correct horse battery staple", first)).toBe(true);
    expect(verifyPassword("correct horse battery staple", second)).toBe(true);
  });

  it("rejects a wrong password and malformed stored values", () => {
    const stored = hashPassword("my-secret-password");

    expect(verifyPassword("wrong-password", stored)).toBe(false);
    expect(verifyPassword("my-secret-password", null)).toBe(false);
    expect(verifyPassword("my-secret-password", undefined)).toBe(false);
    expect(verifyPassword("my-secret-password", "bcrypt$abc$def")).toBe(false);
    expect(verifyPassword("my-secret-password", "scrypt$zz$" + "0".repeat(128))).toBe(false);
    expect(verifyPassword("my-secret-password", stored.slice(0, -2))).toBe(false);
  });
});
