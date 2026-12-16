import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  getLeaderboard,
  LEADERBOARD_RESET_KEY,
  rankPlayers,
  resetLeaderboard,
} from "@/lib/stats/leaderboard";

/** Leaderboard seasons (REQ-ADMIN-6): a reset empties the board but keeps levels (REQ-LEVEL-6). */
const mocks = vi.hoisted(() => ({
  userFind: vi.fn(),
  userUpdateMany: vi.fn(async (..._args: unknown[]) => ({ modifiedCount: 2 })),
  settingFindOne: vi.fn(),
  settingUpdateOne: vi.fn(async (..._args: unknown[]) => ({})),
}));

vi.mock("@/lib/db/mongodb", () => ({ connectToDatabase: vi.fn(async () => undefined) }));
vi.mock("@/models/User", () => ({
  User: {
    find: (...args: unknown[]) => mocks.userFind(...args),
    updateMany: (...args: unknown[]) => mocks.userUpdateMany(...args),
  },
}));
vi.mock("@/models/AppSetting", () => ({
  AppSetting: {
    findOne: (...args: unknown[]) => mocks.settingFindOne(...args),
    updateOne: (...args: unknown[]) => mocks.settingUpdateOne(...args),
  },
}));

const ALICE = "65f000000000000000000001";
const BOB = "65f000000000000000000002";

const users = [
  {
    _id: ALICE,
    username: "alice",
    stats: { wins: 45, losses: 5, draws: 0 },
    season: { wins: 1, losses: 0, draws: 0 },
  },
  {
    _id: BOB,
    username: "bob",
    stats: { wins: 3, losses: 9, draws: 0 },
    season: { wins: 2, losses: 0, draws: 0 },
  },
];

function mockUsers() {
  mocks.userFind.mockReturnValue({ select: () => ({ lean: async () => users }) });
}

beforeEach(() => vi.clearAllMocks());

describe("rankPlayers with lifetime wins", () => {
  it("takes the level from lifetime wins, not the season", () => {
    const [row] = rankPlayers([
      { id: "a", name: "a", wins: 1, losses: 0, draws: 0, totalWins: 45 },
    ]);
    expect(row.level).toBe(3);
  });
});

describe("getLeaderboard", () => {
  it("ranks by lifetime results before any reset", async () => {
    mockUsers();
    mocks.settingFindOne.mockReturnValue({ lean: async () => null });
    const board = await getLeaderboard(10, null);
    expect(board.players.map((p) => p.name)).toEqual(["alice", "bob"]);
    expect(board.resetAt).toBeNull();
  });

  it("ranks by season results after a reset and keeps levels", async () => {
    mockUsers();
    const date = new Date("2026-12-01T00:00:00Z");
    mocks.settingFindOne.mockReturnValue({ lean: async () => ({ date }) });
    const board = await getLeaderboard(10, ALICE);
    expect(board.players.map((p) => [p.name, p.wins, p.level])).toEqual([
      ["bob", 2, 1],
      ["alice", 1, 3],
    ]);
    expect(board.me?.rank).toBe(2);
    expect(board.resetAt).toBe(date.toISOString());
  });
});

describe("resetLeaderboard", () => {
  it("zeroes every season and remembers the time", async () => {
    const now = new Date("2026-12-06T09:00:00Z");
    await expect(resetLeaderboard(now)).resolves.toEqual({ resetAt: now.toISOString() });
    expect(mocks.userUpdateMany).toHaveBeenCalledWith(
      {},
      { $set: { season: { wins: 0, losses: 0, draws: 0 } } },
    );
    expect(mocks.settingUpdateOne).toHaveBeenCalledWith(
      { key: LEADERBOARD_RESET_KEY },
      { $set: { date: now } },
      { upsert: true },
    );
  });
});
