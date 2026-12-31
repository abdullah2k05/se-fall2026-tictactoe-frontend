import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  LOCK_DURATION_MS,
  authenticateUser,
  failedLoginUpdate,
  isAccountLocked,
  successfulLoginUpdate,
} from "@/lib/users/login";

const mocks = vi.hoisted(() => ({
  findOne: vi.fn(),
  verifyPassword: vi.fn(),
  connectToDatabase: vi.fn(async () => undefined),
}));

vi.mock("@/lib/db/mongodb", () => ({ connectToDatabase: mocks.connectToDatabase }));
vi.mock("@/lib/auth/password", () => ({ verifyPassword: mocks.verifyPassword }));
vi.mock("@/models/User", () => ({
  User: { findOne: (...args: unknown[]) => mocks.findOne(...args) },
}));

const now = Date.now();

function user(overrides: Record<string, unknown> = {}) {
  return {
    _id: "u1",
    username: "husnain",
    status: "active",
    passwordHash: "scrypt$salt$hash",
    failedLogins: 0,
    lockedUntil: null,
    save: vi.fn(async () => undefined),
    ...overrides,
  };
}

function found(doc: ReturnType<typeof user> | null) {
  mocks.findOne.mockReturnValue({ select: vi.fn(async () => doc) });
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.connectToDatabase.mockResolvedValue(undefined);
});

describe("login lockout rules", () => {
  it("locks only while the lock time is in the future", () => {
    expect(isAccountLocked(new Date(now + 1000), now)).toBe(true);
    expect(isAccountLocked(new Date(now - 1000), now)).toBe(false);
    expect(isAccountLocked(null, now)).toBe(false);
  });

  it("locks on the fifth failure for 15 minutes", () => {
    expect(failedLoginUpdate(2, now)).toEqual({ failedLogins: 3, lockedUntil: null });
    expect(failedLoginUpdate(4, now)).toEqual({
      failedLogins: 5,
      lockedUntil: new Date(now + LOCK_DURATION_MS),
    });
  });

  it("resets the counter after a successful login", () => {
    expect(successfulLoginUpdate()).toEqual({ failedLogins: 0, lockedUntil: null });
  });
});

describe("authenticateUser", () => {
  it("returns the user and clears previous failures on success", async () => {
    const doc = user({ failedLogins: 3 });
    found(doc);
    mocks.verifyPassword.mockReturnValue(true);

    await expect(authenticateUser("husnain", "password123")).resolves.toBe(doc);
    expect(doc.failedLogins).toBe(0);
    expect(doc.lockedUntil).toBeNull();
    expect(doc.save).toHaveBeenCalledOnce();
  });

  it("increments failures with one generic error message", async () => {
    const doc = user({ failedLogins: 2 });
    found(doc);
    mocks.verifyPassword.mockReturnValue(false);

    await expect(authenticateUser("husnain", "wrong-password")).rejects.toMatchObject({
      code: "UNAUTHORIZED",
      message: "Invalid username or password.",
    });
    expect(doc.failedLogins).toBe(3);
  });

  it("returns RATE_LIMITED on the fifth failure and while locked", async () => {
    const doc = user({ failedLogins: 4 });
    found(doc);
    mocks.verifyPassword.mockReturnValue(false);

    await expect(authenticateUser("husnain", "wrong-password")).rejects.toMatchObject({
      code: "RATE_LIMITED",
      status: 429,
    });
    expect(doc.lockedUntil).toBeInstanceOf(Date);

    mocks.verifyPassword.mockClear();
    found(user({ failedLogins: 5, lockedUntil: new Date(now + 60_000) }));
    await expect(authenticateUser("husnain", "password123")).rejects.toMatchObject({
      code: "RATE_LIMITED",
    });
    expect(mocks.verifyPassword).not.toHaveBeenCalled();
  });

  it("rejects unknown accounts generically and blocked accounts with FORBIDDEN", async () => {
    found(null);
    await expect(authenticateUser("nobody", "password123")).rejects.toMatchObject({
      code: "UNAUTHORIZED",
      message: "Invalid username or password.",
    });

    found(user({ status: "suspended" }));
    await expect(authenticateUser("husnain", "password123")).rejects.toMatchObject({
      code: "FORBIDDEN",
      status: 403,
    });
  });

  it("looks up email identifiers case-insensitively", async () => {
    found(user());
    mocks.verifyPassword.mockReturnValue(true);

    await authenticateUser("Husnain@Example.com", "password123");
    expect(mocks.findOne).toHaveBeenCalledWith({ email: "husnain@example.com" });
  });
});
