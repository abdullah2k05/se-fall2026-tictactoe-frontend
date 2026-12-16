import { ApiError } from "@/lib/api/errors";
import { connectToDatabase } from "@/lib/db/mongodb";
import type { GameRecordJson } from "@/lib/records/schema";
import { GameRecordModel } from "@/models/GameRecord";

type StoredMove = {
  index: number;
  row: number;
  col: number;
  symbol: string;
};

export type StoredGameRecord = {
  id: string;
  idempotencyKey: string;
  boardSize: number;
  mode: string;
  result: string;
  winner?: string | null;
  humanSymbol: string;
  aiSymbol?: string | null;
  completedAt: Date | string;
  moves: StoredMove[];
};

export function toGameRecordJson(record: StoredGameRecord): GameRecordJson {
  return {
    id: record.id,
    idempotencyKey: record.idempotencyKey,
    boardSize: record.boardSize as GameRecordJson["boardSize"],
    mode: record.mode as GameRecordJson["mode"],
    result: record.result as GameRecordJson["result"],
    winner: (record.winner ?? null) as GameRecordJson["winner"],
    humanSymbol: record.humanSymbol as GameRecordJson["humanSymbol"],
    aiSymbol: (record.aiSymbol ?? null) as GameRecordJson["aiSymbol"],
    completedAt: new Date(record.completedAt).toISOString(),
    moves: record.moves.map((move) => ({
      index: move.index,
      row: move.row,
      col: move.col,
      symbol: move.symbol as GameRecordJson["moves"][number]["symbol"],
    })),
  };
}

function findExisting(idempotencyKey: string, id: string) {
  return GameRecordModel.findOne({ $or: [{ idempotencyKey }, { id }] }).lean();
}

export function isDuplicateKeyError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error as { code?: unknown }).code === 11000
  );
}

export async function createGameRecord(
  input: GameRecordJson,
  idempotencyKey: string,
): Promise<{ record: GameRecordJson; created: boolean }> {
  await connectToDatabase();

  const existing = await findExisting(idempotencyKey, input.id);
  if (existing) return { record: toGameRecordJson(existing), created: false };

  try {
    const created = await GameRecordModel.create({
      ...input,
      idempotencyKey,
      completedAt: new Date(input.completedAt),
    });
    return { record: toGameRecordJson(created), created: true };
  } catch (error) {
    if (isDuplicateKeyError(error)) {
      const raced = await findExisting(idempotencyKey, input.id);
      if (raced) return { record: toGameRecordJson(raced), created: false };
      throw new ApiError("CONFLICT", "Unable to resolve the duplicate record.");
    }
    throw error;
  }
}

export async function listGameRecords(): Promise<GameRecordJson[]> {
  await connectToDatabase();
  const docs = await GameRecordModel.find().sort({ completedAt: -1, createdAt: -1 }).lean();
  return docs.map((doc) => toGameRecordJson(doc));
}
