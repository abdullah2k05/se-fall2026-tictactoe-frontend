import { beforeEach, describe, expect, it, vi } from "vitest";
import { buildUserFilter, listAdminUsers, setUserStatus, toAdminUser } from "@/lib/users/admin";

const mocks = vi.hoisted(() => ({
  countDocuments: vi.fn(),
  find: vi.fn(),
  findById: vi.fn(),
  updateMany: vi.fn(async (..._args: unknown[]) => ({ modifiedCount: 0 })),
  connectToDatabase: vi.fn(async () => undefined),
}));

vi.mock("@/lib/db/mongodb", () => ({ connectToDatabase: mocks.connectToDatabase }));
vi.mock("@/models/User", () => ({
  User: {
    countDocuments: (...args: unknown[]) => mocks.countDocuments(...args),
    find: (...args: unknown[]) => mocks.find(...args),
    findById: (...args: unknown[]) => mocks.findById(...args),
    updateMany: (...args: unknown[]) => mocks.updateMany(...args),
  },
}));

const adminId = "65f000000000000000000001";
const otherId = "65f000000000000000000002";

beforeEach(() => {
  vi.clearAllMocks();
  mocks.connectToDatabase.mockResolvedValue(undefined);
});

describe("admin user DTO and search", () => {
  it("includes moderation fields but never the password hash", () => {
    const dto = toAdminUser({
      _id: otherId,
      username: "husnain",
      email: "husnain@example.com",
      displayName: "Husnain",
      isGuest: false,
      role: "player",
      status: "suspended",
      stats: { wins: 40 },
      passwordHash: "scrypt$secret$hash",
    } as never);

    expect(dto).toEqual({
      id: otherId,
      username: "husnain",
      email: "husnain@example.com",
      displayName: "Husnain",
      isGuest: false,
      role: "player",
      status: "suspended",
      chatMuted: false,
      level: 3,
    });
    expect(dto).not.toHaveProperty("passwordHash");
  });

  it("escapes regex characters in the query", () => {
    const filter = buildUserFilter(" a.b ");
    const patterns = Object.values(filter.$or ?? {}).map(
      (part) => Object.values(part)[0],
    ) as RegExp[];
    for (const pattern of patterns) {
      expect(pattern.test("a.b")).toBe(true);
      expect(pattern.test("axb")).toBe(false);
    }
    expect(buildUserFilter("  ")).toEqual({});
  });

  it("lists 20 users per page and counts all matches", async () => {
    mocks.countDocuments.mockResolvedValue(21);
    const lean = vi.fn(async () => [
      {
        _id: otherId,
        username: "husnain",
        email: "husnain@example.com",
        role: "player",
        status: "active",
        stats: { wins: 0 },
      },
    ]);
    const limit = vi.fn(() => ({ lean }));
    const skip = vi.fn(() => ({ limit }));
    const sort = vi.fn(() => ({ skip }));
    mocks.find.mockReturnValue({ sort });

    const result = await listAdminUsers("husnain", 2);
    expect(mocks.countDocuments).toHaveBeenCalledWith(buildUserFilter("husnain"));
    expect(skip).toHaveBeenCalledWith(20);
    expect(limit).toHaveBeenCalledWith(20);
    expect(result).toMatchObject({ total: 21, page: 2, pageSize: 20, totalPages: 2 });
    expect(result.users[0].username).toBe("husnain");
  });
});

describe("setUserStatus", () => {
  it("changes another account's status", async () => {
    const user = {
      _id: { toString: () => otherId },
      status: "active",
      save: vi.fn(async () => undefined),
    };
    mocks.findById.mockResolvedValue(user);

    await expect(setUserStatus(otherId, "banned", adminId)).resolves.toMatchObject({
      id: otherId,
      status: "banned",
    });
    expect(user.save).toHaveBeenCalledOnce();
  });

  it("refuses to change the admin's own status", async () => {
    mocks.findById.mockResolvedValue({
      _id: { toString: () => adminId },
      status: "active",
      save: vi.fn(),
    });
    await expect(setUserStatus(adminId, "suspended", adminId)).rejects.toMatchObject({
      code: "FORBIDDEN",
      status: 403,
    });
  });

  it("rejects invalid ids and missing users", async () => {
    await expect(setUserStatus("bad-id", "active", adminId)).rejects.toMatchObject({
      code: "VALIDATION_ERROR",
    });
    mocks.findById.mockResolvedValue(null);
    await expect(setUserStatus(otherId, "active", adminId)).rejects.toMatchObject({
      code: "NOT_FOUND",
    });
  });
});
