import { beforeEach, describe, expect, it, vi } from "vitest";
import { gameRecordSchema } from "@/lib/records/schema";
import { createGameRecord, isDuplicateKeyError, toGameRecordJson } from "@/lib/records/service";
import { computeRecordStats } from "@/lib/records/stats";

const mocks = vi.hoisted(() => ({
  connect: vi.fn(),
  findOne: vi.fn(),
  create: vi.fn(),
}));

vi.mock("@/lib/db/mongodb", () => ({ connectToDatabase: mocks.connect }));
vi.mock("@/models/GameRecord", () => ({
  GameRecordModel: { findOne: mocks.findOne, create: mocks.create },
}));

type RecordBody = {
  id: string;
  idempotencyKey: string;
  boardSize: 3 | 4;
  mode: "friend" | "ai";
  result: "win" | "draw";
  winner: "X" | "O" | null;
  humanSymbol: "X" | "O";
  aiSymbol: "X" | "O" | null;
  completedAt: string;
  moves: { index: number; row: number; col: number; symbol: "X" | "O" }[];
};

function record(overrides: Partial<RecordBody> = {}): RecordBody {
  return {
    id: "r1",
    idempotencyKey: "r1",
    boardSize: 3,
    mode: "friend",
    result: "win",
    winner: "X",
    humanSymbol: "X",
    aiSymbol: null,
    completedAt: "2026-11-04T10:00:00.000Z",
    moves: [{ index: 0, row: 0, col: 0, symbol: "X" }],
    ...overrides,
  };
}

function storedRecord(overrides: Partial<RecordBody> = {}) {
  const body = record(overrides);
  return {
    ...body,
    completedAt: new Date(body.completedAt),
    createdAt: new Date("2026-11-04T10:01:00.000Z"),
  };
}

function expectedJson(overrides: Partial<RecordBody> = {}) {
  const body = record(overrides);
  return { ...body, completedAt: new Date(body.completedAt).toISOString() };
}

beforeEach(() => {
  vi.resetAllMocks();
  mocks.connect.mockResolvedValue({});
});

describe("game record schema", () => {
  it("accepts valid 3x3 and 4x4 records", () => {
    expect(gameRecordSchema.safeParse(record()).success).toBe(true);
    expect(
      gameRecordSchema.safeParse(
        record({
          boardSize: 4,
          mode: "ai",
          winner: "O",
          aiSymbol: "O",
          moves: [{ index: 15, row: 3, col: 3, symbol: "O" }],
        }),
      ).success,
    ).toBe(true);
  });

  it("rejects malformed fields", () => {
    expect(gameRecordSchema.safeParse({ ...record(), id: "" }).success).toBe(false);
    expect(gameRecordSchema.safeParse({ ...record(), completedAt: "not-a-date" }).success).toBe(false);
    expect(gameRecordSchema.safeParse({ ...record(), boardSize: 5 }).success).toBe(false);
  });

  it("enforces win/draw winner consistency", () => {
    expect(gameRecordSchema.safeParse(record({ result: "draw", winner: null })).success).toBe(true);
    expect(gameRecordSchema.safeParse(record({ result: "draw", winner: "X" })).success).toBe(false);
    expect(gameRecordSchema.safeParse(record({ result: "win", winner: null })).success).toBe(false);
  });

  it("accepts a friend-mode win by either symbol", () => {
    expect(gameRecordSchema.safeParse(record({ winner: "O" })).success).toBe(true);
    expect(
      gameRecordSchema.safeParse(
        record({ mode: "ai", winner: "X", humanSymbol: "O", aiSymbol: "X" }),
      ).success,
    ).toBe(true);
  });

  it("enforces move bounds, coordinates and duplicate cells", () => {
    expect(
      gameRecordSchema.safeParse(
        record({ boardSize: 4, moves: [{ index: 16, row: 4, col: 4, symbol: "O" }] }),
      ).success,
    ).toBe(false);
    expect(
      gameRecordSchema.safeParse(record({ moves: [{ index: 1, row: 0, col: 0, symbol: "O" }] })).success,
    ).toBe(false);
    expect(
      gameRecordSchema.safeParse(
        record({
          moves: [
            { index: 0, row: 0, col: 0, symbol: "X" },
            { index: 0, row: 0, col: 0, symbol: "O" },
          ],
        }),
      ).success,
    ).toBe(false);
  });
});

describe("computeRecordStats", () => {
  it("matches frontend totals and by-symbol breakdown", () => {
    const records = [
      record({ id: "1", idempotencyKey: "1", winner: "X" }),
      record({ id: "2", idempotencyKey: "2", winner: "O" }),
      record({ id: "3", idempotencyKey: "3", result: "draw", winner: null }),
    ];
    expect(computeRecordStats(records)).toEqual({
      played: 3,
      wins: 1,
      losses: 1,
      draws: 1,
      winRate: 33.3,
      bySymbol: {
        X: { played: 3, wins: 1, losses: 1, draws: 1, winRate: 33.3 },
        O: { played: 3, wins: 1, losses: 1, draws: 1, winRate: 33.3 },
      },
    });
  });

  it("returns zero rates for empty and winless histories", () => {
    expect(computeRecordStats([]).winRate).toBe(0);
    const losses = [
      record({ id: "1", idempotencyKey: "1", winner: "O" }),
      record({ id: "2", idempotencyKey: "2", winner: "O" }),
    ];
    expect(computeRecordStats(losses).winRate).toBe(0);
    expect(computeRecordStats(losses).losses).toBe(2);
  });
});

describe("record mapping and idempotency", () => {
  it("maps a stored record to the exact frontend shape", () => {
    const mapped = toGameRecordJson(storedRecord());
    expect(mapped).toEqual(expectedJson());
    expect(mapped).not.toHaveProperty("pending");
    expect(mapped).not.toHaveProperty("_id");
    expect(mapped).not.toHaveProperty("createdAt");
  });

  it("detects Mongo duplicate-key errors", () => {
    expect(isDuplicateKeyError({ code: 11000 })).toBe(true);
    expect(isDuplicateKeyError(new Error("duplicate"))).toBe(false);
  });

  it("creates a new record", async () => {
    mocks.findOne.mockReturnValue({ lean: async () => null });
    mocks.create.mockResolvedValue(storedRecord());
    const input = gameRecordSchema.parse(record());
    const result = await createGameRecord(input, input.idempotencyKey);
    expect(result).toEqual({ record: expectedJson(), created: true });
    expect(mocks.create).toHaveBeenCalledWith(expect.objectContaining({ id: "r1", idempotencyKey: "r1" }));
    expect(mocks.create.mock.calls[0][0].completedAt).toBeInstanceOf(Date);
  });

  it("returns the existing record for a duplicate idempotency key", async () => {
    mocks.findOne.mockReturnValue({ lean: async () => storedRecord() });
    const input = gameRecordSchema.parse(record());
    const result = await createGameRecord(input, input.idempotencyKey);
    expect(result).toEqual({ record: expectedJson(), created: false });
    expect(mocks.create).not.toHaveBeenCalled();
  });

  it("resolves a duplicate-key race by fetching the stored record", async () => {
    mocks.findOne
      .mockReturnValueOnce({ lean: async () => null })
      .mockReturnValueOnce({ lean: async () => storedRecord() });
    mocks.create.mockRejectedValueOnce({ code: 11000 });
    const input = gameRecordSchema.parse(record());
    const result = await createGameRecord(input, input.idempotencyKey);
    expect(result.created).toBe(false);
    expect(result.record).toEqual(expectedJson());
  });
});
