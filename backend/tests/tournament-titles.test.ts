import { beforeEach, describe, expect, it, vi } from "vitest";
import { listTournamentTitles, toTitle } from "@/lib/tournaments/titles";

/** Tournament wins shown on the profile (REQ-TOUR-9). */
const mocks = vi.hoisted(() => ({ tournamentFind: vi.fn() }));

vi.mock("@/lib/db/mongodb", () => ({ connectToDatabase: vi.fn(async () => undefined) }));
vi.mock("@/models/Tournament", () => ({
  Tournament: { find: (...args: unknown[]) => mocks.tournamentFind(...args) },
}));

const ALICE = "65f000000000000000000001";

beforeEach(() => vi.clearAllMocks());

describe("tournament titles", () => {
  it("maps a won tournament", () => {
    const updatedAt = new Date("2026-12-04T18:00:00Z");
    expect(toTitle({ _id: "t1", name: "Friday Cup", updatedAt })).toEqual({
      id: "t1",
      name: "Friday Cup",
      wonAt: updatedAt.toISOString(),
    });
  });

  it("lists finished tournaments the player won", async () => {
    const chain = {
      select: () => chain,
      sort: () => chain,
      limit: () => chain,
      lean: async () => [{ _id: "t1", name: "Friday Cup", updatedAt: new Date(0) }],
    };
    mocks.tournamentFind.mockReturnValue(chain);
    const titles = await listTournamentTitles(ALICE);
    expect(titles).toHaveLength(1);
    expect(String(mocks.tournamentFind.mock.calls[0][0].champion)).toBe(ALICE);
    expect(mocks.tournamentFind.mock.calls[0][0].status).toBe("finished");
    await expect(listTournamentTitles("bad")).resolves.toEqual([]);
  });
});
