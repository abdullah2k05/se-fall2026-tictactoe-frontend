import { beforeEach, describe, expect, it, vi } from "vitest";
import { GET } from "@/app/api/v1/users/me/route";
import { ApiError } from "@/lib/api/errors";
import { requireUser } from "@/lib/auth/session";

vi.mock("next/server", () => ({ connection: async () => {} }));
vi.mock("@/lib/auth/session", () => ({ requireUser: vi.fn() }));

beforeEach(() => vi.clearAllMocks());

describe("GET /api/v1/users/me", () => {
  it("returns the safe public user", async () => {
    vi.mocked(requireUser).mockResolvedValue({
      _id: "u1",
      username: "husnain",
      displayName: "Husnain",
      isGuest: false,
      role: "player",
      stats: { wins: 20, losses: 1, draws: 1 },
    } as never);

    const res = await GET(new Request("http://localhost/api/v1/users/me"));
    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toEqual({
      success: true,
      data: {
        id: "u1",
        username: "husnain",
        displayName: "Husnain",
        isGuest: false,
        role: "player",
        twoFactorEnabled: false,
        level: 2,
        winsToNextLevel: 20,
        stats: { wins: 20, losses: 1, draws: 1 },
      },
    });
  });

  it("returns 401 when nobody is logged in", async () => {
    vi.mocked(requireUser).mockRejectedValue(new ApiError("UNAUTHORIZED"));

    const res = await GET(new Request("http://localhost/api/v1/users/me"));
    expect(res.status).toBe(401);
    await expect(res.json()).resolves.toMatchObject({
      success: false,
      error: { code: "UNAUTHORIZED" },
    });
  });
});
