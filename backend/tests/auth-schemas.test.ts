import { describe, expect, it } from "vitest";
import { loginSchema, registerSchema } from "@/lib/auth/schemas";

describe("auth schemas", () => {
  it("accepts a valid registration", () => {
    expect(
      registerSchema.parse({
        username: "Husnain_7",
        email: "husnain@example.com",
        password: "abcdefgh",
      }),
    ).toEqual({
      username: "Husnain_7",
      email: "husnain@example.com",
      password: "abcdefgh",
    });
  });

  it("rejects bad usernames, emails and short passwords", () => {
    for (const username of ["ab", "has space", "dash-name", "x".repeat(21), ""]) {
      expect(
        registerSchema.safeParse({ username, email: "a@b.com", password: "abcdefgh" }).success,
      ).toBe(false);
    }
    expect(
      registerSchema.safeParse({ username: "husnain", email: "nope", password: "abcdefgh" })
        .success,
    ).toBe(false);
    expect(
      registerSchema.safeParse({ username: "husnain", email: "a@b.com", password: "1234567" })
        .success,
    ).toBe(false);
  });

  it("accepts a username or email as the login identifier", () => {
    expect(loginSchema.parse({ identifier: "husnain", password: "x" })).toEqual({
      identifier: "husnain",
      password: "x",
    });
    expect(loginSchema.safeParse({ identifier: "", password: "x" }).success).toBe(false);
    expect(loginSchema.safeParse({ identifier: "husnain" }).success).toBe(false);
  });
});
