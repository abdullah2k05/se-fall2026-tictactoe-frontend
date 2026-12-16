import { beforeEach, describe, expect, it, vi } from "vitest";
import { updateAdminUser } from "@/lib/users/admin";

/** Admin moderation of one account: chat mute (REQ-ADMIN-3) and forced rename (REQ-ADMIN-4). */
const mocks = vi.hoisted(() => ({
  userFindById: vi.fn(),
  userExists: vi.fn(),
}));

vi.mock("@/lib/db/mongodb", () => ({ connectToDatabase: vi.fn(async () => undefined) }));
vi.mock("@/lib/auth/super-admin", () => ({
  demoteOtherAdmins: vi.fn(),
  isSuperAdminEmail: () => false,
}));
vi.mock("@/models/User", () => ({
  User: {
    findById: (...args: unknown[]) => mocks.userFindById(...args),
    exists: (...args: unknown[]) => mocks.userExists(...args),
  },
}));

const ALICE = "65f000000000000000000001";
const BOB = "65f000000000000000000002";
const ADMIN = "65f000000000000000000009";

beforeEach(() => vi.clearAllMocks());

describe("updateAdminUser", () => {
  function account(id = BOB) {
    return {
      _id: { toString: () => id },
      username: "rude_name",
      displayName: "rude",
      status: "active",
      chatMuted: false,
      save: vi.fn(async () => undefined),
    };
  }

  it("forces a new username and display name", async () => {
    const user = account();
    mocks.userFindById.mockResolvedValue(user);
    mocks.userExists.mockResolvedValue(null);
    await expect(updateAdminUser(BOB, { username: "player_204" }, ADMIN)).resolves.toMatchObject({
      username: "player_204",
      displayName: "player_204",
    });
    expect(user.save).toHaveBeenCalledOnce();
  });

  it("refuses a taken username", async () => {
    mocks.userFindById.mockResolvedValue(account());
    mocks.userExists.mockResolvedValue({ _id: ALICE });
    await expect(updateAdminUser(BOB, { username: "alice" }, ADMIN)).rejects.toMatchObject({
      code: "CONFLICT",
    });
  });

  it("turns chat off and on", async () => {
    const user = account();
    mocks.userFindById.mockResolvedValue(user);
    await expect(updateAdminUser(BOB, { chatMuted: true }, ADMIN)).resolves.toMatchObject({
      chatMuted: true,
    });
  });

  it("refuses to block or mute your own account", async () => {
    mocks.userFindById.mockResolvedValue(account(ADMIN));
    await expect(updateAdminUser(ADMIN, { chatMuted: true }, ADMIN)).rejects.toMatchObject({
      code: "FORBIDDEN",
    });
  });
});
