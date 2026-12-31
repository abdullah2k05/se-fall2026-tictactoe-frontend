import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  canReport,
  reportBodySchema,
  reportMessage,
  resolveReport,
  senderUpdate,
} from "@/lib/chat/reports";

/** Chat reports (REQ-CHAT-6) and the admin's review of them (REQ-ADMIN-3). */
const mocks = vi.hoisted(() => ({
  gameFindById: vi.fn(),
  messageFindById: vi.fn(),
  reportFindById: vi.fn(),
  reportUpdateOne: vi.fn(async (..._args: unknown[]) => ({ modifiedCount: 1 })),
  reportUpdateMany: vi.fn(async (..._args: unknown[]) => ({ modifiedCount: 3 })),
  userUpdateOne: vi.fn(async (..._args: unknown[]) => ({ modifiedCount: 1 })),
}));

const lean = (value: unknown) => ({
  select: () => ({ lean: async () => value }),
  lean: async () => value,
});

vi.mock("@/lib/db/mongodb", () => ({ connectToDatabase: vi.fn(async () => undefined) }));
vi.mock("@/models/Game", () => ({
  Game: { findById: (...args: unknown[]) => mocks.gameFindById(...args) },
}));
vi.mock("@/models/ChatMessage", () => ({
  ChatMessage: { findById: (...args: unknown[]) => mocks.messageFindById(...args) },
}));
vi.mock("@/models/ChatReport", () => ({
  ChatReport: {
    findById: (...args: unknown[]) => mocks.reportFindById(...args),
    updateOne: (...args: unknown[]) => mocks.reportUpdateOne(...args),
    updateMany: (...args: unknown[]) => mocks.reportUpdateMany(...args),
  },
}));
vi.mock("@/models/User", () => ({
  User: { updateOne: (...args: unknown[]) => mocks.userUpdateOne(...args) },
}));

const GAME = "65f0000000000000000000a1";
const MESSAGE = "65f0000000000000000000b1";
const ALICE = "65f000000000000000000001";
const BOB = "65f000000000000000000002";
const CAROL = "65f000000000000000000003";
const ADMIN = "65f000000000000000000009";

beforeEach(() => vi.clearAllMocks());

describe("canReport", () => {
  const game = { playerX: ALICE, playerO: BOB };
  const message = { game: GAME, user: BOB };

  it("lets a player report the opponent's message", () => {
    expect(canReport(game, message, GAME, ALICE)).toEqual({ ok: true });
  });

  it("refuses spectators, own messages and messages of another game", () => {
    expect(canReport(game, message, GAME, CAROL)).toEqual({ ok: false, reason: "NOT_A_PLAYER" });
    expect(canReport(game, message, GAME, BOB)).toEqual({ ok: false, reason: "OWN_MESSAGE" });
    expect(canReport(game, { game: "other", user: BOB }, GAME, ALICE)).toEqual({
      ok: false,
      reason: "WRONG_GAME",
    });
  });
});

describe("senderUpdate", () => {
  it("maps each action to the account change", () => {
    expect(senderUpdate("dismiss")).toBeNull();
    expect(senderUpdate("mute")).toEqual({ chatMuted: true });
    expect(senderUpdate("ban")).toEqual({ status: "banned" });
  });
});

describe("reportBodySchema", () => {
  it("accepts an empty body and trims the reason", () => {
    expect(reportBodySchema.parse(null)).toEqual({});
    expect(reportBodySchema.parse({ reason: "  insults " })).toEqual({ reason: "insults" });
    expect(() => reportBodySchema.parse({ reason: "x".repeat(201) })).toThrow();
  });
});

describe("reportMessage", () => {
  it("stores one report per message and reporter (upsert)", async () => {
    mocks.gameFindById.mockReturnValue(lean({ playerX: ALICE, playerO: BOB }));
    mocks.messageFindById.mockReturnValue(
      lean({ _id: MESSAGE, game: GAME, user: BOB, text: "bad words" }),
    );

    await expect(reportMessage(ALICE, GAME, MESSAGE, "insults")).resolves.toEqual({
      reported: true,
    });
    const [filter, update, options] = mocks.reportUpdateOne.mock.calls[0] as [
      Record<string, unknown>,
      { $setOnInsert: Record<string, unknown> },
      unknown,
    ];
    expect(String(filter.reporter)).toBe(ALICE);
    expect(update.$setOnInsert).toMatchObject({ sender: BOB, text: "bad words", status: "open" });
    expect(options).toEqual({ upsert: true });
  });

  it("refuses to report your own message", async () => {
    mocks.gameFindById.mockReturnValue(lean({ playerX: ALICE, playerO: BOB }));
    mocks.messageFindById.mockReturnValue(lean({ _id: MESSAGE, game: GAME, user: ALICE }));
    await expect(reportMessage(ALICE, GAME, MESSAGE)).rejects.toMatchObject({
      code: "VALIDATION_ERROR",
    });
  });

  it("answers 404 for bad ids and missing messages", async () => {
    await expect(reportMessage(ALICE, "bad", MESSAGE)).rejects.toMatchObject({
      code: "NOT_FOUND",
    });
    mocks.gameFindById.mockReturnValue(lean({ playerX: ALICE, playerO: BOB }));
    mocks.messageFindById.mockReturnValue(lean(null));
    await expect(reportMessage(ALICE, GAME, MESSAGE)).rejects.toMatchObject({
      code: "NOT_FOUND",
    });
  });
});

describe("resolveReport", () => {
  const report = (sender = BOB, status = "open") => ({ _id: "r1", sender, status });

  it("dismisses only this report", async () => {
    mocks.reportFindById.mockResolvedValue(report());
    await expect(resolveReport(MESSAGE, "dismiss", ADMIN)).resolves.toEqual({ resolved: 1 });
    expect(mocks.userUpdateOne).not.toHaveBeenCalled();
    expect(mocks.reportUpdateOne.mock.calls[0][1]).toMatchObject({
      $set: { status: "dismissed", action: "dismiss" },
    });
  });

  it("mutes the sender and closes all their open reports", async () => {
    mocks.reportFindById.mockResolvedValue(report());
    await expect(resolveReport(MESSAGE, "mute", ADMIN)).resolves.toEqual({ resolved: 3 });
    expect(mocks.userUpdateOne).toHaveBeenCalledWith({ _id: BOB }, { $set: { chatMuted: true } });
    expect(mocks.reportUpdateMany.mock.calls[0][0]).toEqual({ sender: BOB, status: "open" });
  });

  it("bans the sender", async () => {
    mocks.reportFindById.mockResolvedValue(report());
    await resolveReport(MESSAGE, "ban", ADMIN);
    expect(mocks.userUpdateOne).toHaveBeenCalledWith({ _id: BOB }, { $set: { status: "banned" } });
  });

  it("refuses closed reports, unknown reports and acting on yourself", async () => {
    mocks.reportFindById.mockResolvedValue(report(BOB, "dismissed"));
    await expect(resolveReport(MESSAGE, "mute", ADMIN)).rejects.toMatchObject({
      code: "CONFLICT",
    });
    mocks.reportFindById.mockResolvedValue(null);
    await expect(resolveReport(MESSAGE, "mute", ADMIN)).rejects.toMatchObject({
      code: "NOT_FOUND",
    });
    mocks.reportFindById.mockResolvedValue(report(ADMIN));
    await expect(resolveReport(MESSAGE, "ban", ADMIN)).rejects.toMatchObject({
      code: "FORBIDDEN",
    });
  });
});
