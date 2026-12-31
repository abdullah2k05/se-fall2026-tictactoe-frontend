import { describe, expect, it } from "vitest";
import { buildRegisteredUser } from "@/lib/users/create";
import { toPublicUser } from "@/lib/users/public";

describe("public user DTO", () => {
  it("returns only public fields and derives level from wins", () => {
    const publicUser = toPublicUser({
      _id: "u1",
      username: "husnain",
      displayName: "  Husnain Raza  ",
      isGuest: false,
      role: "player",
      stats: { wins: 21, losses: 3, draws: 2 },
    });

    expect(publicUser).toEqual({
      id: "u1",
      username: "husnain",
      displayName: "Husnain Raza",
      isGuest: false,
      role: "player",
      twoFactorEnabled: false,
      level: 2,
      winsToNextLevel: 19,
      stats: { wins: 21, losses: 3, draws: 2 },
    });
    expect(publicUser).not.toHaveProperty("email");
    expect(publicUser).not.toHaveProperty("passwordHash");
  });

  it("falls back to the username for a blank display name and defaults missing stats", () => {
    const publicUser = toPublicUser({
      _id: "g1",
      username: "Guest-1234",
      displayName: null,
      isGuest: true,
      role: "player",
      stats: {},
    });

    expect(publicUser.displayName).toBe("Guest-1234");
    expect(publicUser.level).toBe(1);
    expect(publicUser.winsToNextLevel).toBe(20);
    expect(publicUser.stats).toEqual({ wins: 0, losses: 0, draws: 0 });
  });
});

describe("new registered user", () => {
  it("normalises the email and starts at level 1 with zero stats", () => {
    const user = buildRegisteredUser(
      { username: "husnain", email: " Husnain@Example.COM ", password: "abcdefgh" },
      "scrypt$salt$hash",
    );

    expect(user).toMatchObject({
      username: "husnain",
      email: "husnain@example.com",
      passwordHash: "scrypt$salt$hash",
      role: "player",
      isGuest: false,
      emailVerified: false, // until the emailed sign-up code is entered (NFR-2)
      status: "active",
      stats: { wins: 0, losses: 0, draws: 0 },
    });
    expect(toPublicUser({ ...user, _id: "u1" }).level).toBe(1);
  });
});
