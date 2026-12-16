import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api/errors";
import { createSessionToken, requireAdmin } from "@/lib/auth/session";

const mocks = vi.hoisted(() => ({ get: vi.fn(), findById: vi.fn() }));
const secret = "test-secret-with-enough-length";

vi.mock("next/headers", () => ({ cookies: async () => ({ get: mocks.get }) }));
vi.mock("next/server", () => ({ connection: async () => {} }));
vi.mock("@/lib/db/mongodb", () => ({ connectToDatabase: vi.fn(async () => undefined) }));
vi.mock("@/models/User", () => ({
  User: { findById: (...args: unknown[]) => mocks.findById(...args) },
}));

const tokenFor = (role: "player" | "admin") =>
  createSessionToken({ userId: "u1", username: "husnain", isGuest: false, role }, { secret });

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv("SESSION_SECRET", secret);
});

describe("requireAdmin", () => {
  it("allows the super admin (admin@gmail.com)", async () => {
    mocks.get.mockReturnValue({ value: tokenFor("admin") });
    mocks.findById.mockResolvedValue({ status: "active", role: "admin", email: "admin@gmail.com" });
    await expect(requireAdmin()).resolves.toMatchObject({ role: "admin" });
  });

  it("turns any other admin account into an organizer and refuses it", async () => {
    const save = vi.fn(async () => undefined);
    const user = { status: "active", role: "admin", email: "old-admin@example.com", save };
    mocks.get.mockReturnValue({ value: tokenFor("admin") });
    mocks.findById.mockResolvedValue(user);
    await expect(requireAdmin()).rejects.toMatchObject({ code: "FORBIDDEN", status: 403 });
    expect(user.role).toBe("organizer");
    expect(save).toHaveBeenCalled();
  });

  it("rejects a player with FORBIDDEN", async () => {
    mocks.get.mockReturnValue({ value: tokenFor("player") });
    mocks.findById.mockResolvedValue({ status: "active", role: "player" });
    await expect(requireAdmin()).rejects.toMatchObject({ code: "FORBIDDEN", status: 403 });
  });

  it("rejects an anonymous visitor with UNAUTHORIZED", async () => {
    mocks.get.mockReturnValue(undefined);
    await expect(requireAdmin()).rejects.toBeInstanceOf(ApiError);
    expect(mocks.findById).not.toHaveBeenCalled();
  });
});
