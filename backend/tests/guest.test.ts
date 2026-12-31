import { beforeEach, describe, expect, it, vi } from "vitest";
import { createGuestUser, makeGuestUsername } from "@/lib/users/guest";

const mocks = vi.hoisted(() => ({
  exists: vi.fn(),
  create: vi.fn(),
  connectToDatabase: vi.fn(async () => undefined),
}));

vi.mock("@/lib/db/mongodb", () => ({ connectToDatabase: mocks.connectToDatabase }));
vi.mock("@/models/User", () => ({
  User: {
    exists: (...args: unknown[]) => mocks.exists(...args),
    create: (...args: unknown[]) => mocks.create(...args),
  },
}));

beforeEach(() => {
  vi.clearAllMocks();
  mocks.connectToDatabase.mockResolvedValue(undefined);
});

describe("makeGuestUsername", () => {
  it("pads four random digits", () => {
    expect(makeGuestUsername(() => 42)).toBe("Guest-0042");
    expect(makeGuestUsername(() => 9876)).toBe("Guest-9876");
    expect(makeGuestUsername(() => 0)).toBe("Guest-0000");
  });
});

describe("createGuestUser", () => {
  it("never creates an account without an email or password", async () => {
    mocks.exists.mockResolvedValueOnce(false);
    mocks.create.mockImplementation(async (data: Record<string, unknown>) => ({
      _id: "g1",
      ...data,
    }));

    const guest = await createGuestUser();
    expect(guest).toMatchObject({ isGuest: true, role: "player" });
    expect(guest.username).toMatch(/^Guest-\d{4}$/);
    expect(mocks.create).toHaveBeenCalledWith(
      expect.not.objectContaining({ email: expect.anything(), passwordHash: expect.anything() }),
    );
  });

  it("retries a taken username and a duplicate-key race", async () => {
    mocks.exists.mockResolvedValueOnce(true).mockResolvedValueOnce(false);
    mocks.create
      .mockRejectedValueOnce({ code: 11000 })
      .mockResolvedValueOnce({ _id: "g2", username: "Guest-0042" });

    const guest = await createGuestUser();
    expect(guest._id).toBe("g2");
    expect(mocks.exists).toHaveBeenCalledTimes(3);
    expect(mocks.create).toHaveBeenCalledTimes(2);
  });

  it("gives up after repeated conflicts", async () => {
    mocks.exists.mockResolvedValue(true);
    await expect(createGuestUser()).rejects.toMatchObject({ code: "CONFLICT", status: 409 });
    expect(mocks.create).not.toHaveBeenCalled();
  });
});
