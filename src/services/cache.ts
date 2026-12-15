import { cellCount, isValidCellIndex } from '../domain/rules';
import {
  type BoardSize,
  type GameRecord,
  type GameStatus,
  type Move,
  type Session,
  type Symbol,
  type WinningLine,
  isBoardSize,
  isGameMode,
  isGameStatus,
  isSymbol,
} from '../domain/types';

export const CACHE_KEY = 'ttt.cache.v1';
export const CACHE_VERSION = 1;

export interface CacheData {
  version: number;
  session: Session | null;
  history: GameRecord[];
  pending: GameRecord[];
}

export interface CacheRead {
  data: CacheData;
  reset: boolean;
}

/** Returns an empty, versioned cache structure. */
export function emptyCache(): CacheData {
  return { version: CACHE_VERSION, session: null, history: [], pending: [] };
}

function storageOrNull(): Storage | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}

function safeRemoveCache(storage: Storage | null): void {
  try {
    storage?.removeItem(CACHE_KEY);
  } catch {
    // ignore unavailable storage
  }
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.length > 0;
}

function isValidDateString(value: unknown): value is string {
  return typeof value === 'string' && !Number.isNaN(Date.parse(value));
}

function parseMove(value: unknown, boardSize: BoardSize): Move | null {
  if (!isObject(value)) return null;
  const { index, row, col, symbol } = value;
  if (typeof index !== 'number' || !isValidCellIndex(index, boardSize)) return null;
  if (typeof row !== 'number' || typeof col !== 'number') return null;
  if (!isSymbol(symbol)) return null;
  return { index, row, col, symbol };
}

function parseMoves(value: unknown, boardSize: BoardSize): Move[] | null {
  if (!Array.isArray(value)) return null;
  const moves: Move[] = [];
  for (const item of value) {
    const move = parseMove(item, boardSize);
    if (!move) return null;
    moves.push(move);
  }
  return moves;
}

function parseWinningLine(value: unknown): WinningLine | null {
  if (!isObject(value)) return null;
  const { indices, symbol } = value;
  if (!Array.isArray(indices) || !indices.every((index) => typeof index === 'number' && Number.isInteger(index))) {
    return null;
  }
  if (!isSymbol(symbol)) return null;
  return { indices, symbol };
}

/** Validates and normalizes an untrusted game record payload, returning `null` if invalid. */
export function parseRecord(value: unknown): GameRecord | null {
  if (!isObject(value)) return null;
  const {
    id,
    idempotencyKey,
    boardSize,
    mode,
    result,
    winner,
    humanSymbol,
    aiSymbol,
    completedAt,
    moves,
    pending,
  } = value;
  if (!isNonEmptyString(id)) return null;
  if (!isBoardSize(boardSize) || !isGameMode(mode)) return null;
  if (result !== 'win' && result !== 'draw') return null;
  if (winner !== null && !isSymbol(winner)) return null;
  if (!isSymbol(humanSymbol)) return null;
  if (aiSymbol !== null && !isSymbol(aiSymbol)) return null;
  if (!isValidDateString(completedAt)) return null;
  const parsedMoves = parseMoves(moves, boardSize);
  if (!parsedMoves) return null;

  return {
    id,
    idempotencyKey: isNonEmptyString(idempotencyKey) ? idempotencyKey : id,
    boardSize,
    mode,
    result,
    winner: winner as Symbol | null,
    humanSymbol,
    aiSymbol: aiSymbol as Symbol | null,
    completedAt,
    moves: parsedMoves,
    pending: pending === true,
  };
}

/** Validates and normalizes a serialized session payload, returning `null` if invalid. */
export function parseSession(value: unknown): Session | null {
  if (!isObject(value)) return null;
  const {
    id,
    mode,
    boardSize,
    humanSymbol,
    aiSymbol,
    board,
    activeSymbol,
    status,
    moves,
    winningLine,
    winner,
    version,
    startedAt,
    completedAt,
    resultRecorded,
  } = value;
  if (!isNonEmptyString(id)) return null;
  if (!isGameMode(mode) || !isBoardSize(boardSize)) return null;
  if (!isSymbol(humanSymbol) || !isSymbol(activeSymbol)) return null;
  if (aiSymbol !== null && !isSymbol(aiSymbol)) return null;
  if (!Array.isArray(board) || board.length !== cellCount(boardSize)) return null;
  if (!board.every((cell) => cell === null || isSymbol(cell))) return null;
  if (!isGameStatus(status)) return null;
  const parsedMoves = parseMoves(moves, boardSize);
  if (!parsedMoves) return null;
  const parsedLine = winningLine === null ? null : parseWinningLine(winningLine);
  if (winningLine !== null && parsedLine === null) return null;
  if (winner !== null && !isSymbol(winner)) return null;
  if (typeof version !== 'number' || !Number.isInteger(version)) return null;
  if (!isValidDateString(startedAt)) return null;
  if (completedAt !== null && !isValidDateString(completedAt)) return null;
  if (typeof resultRecorded !== 'boolean') return null;

  return {
    id,
    mode,
    boardSize,
    humanSymbol,
    aiSymbol: aiSymbol as Symbol | null,
    board,
    activeSymbol,
    status: status as GameStatus,
    moves: parsedMoves,
    winningLine: parsedLine,
    winner: winner as Symbol | null,
    version,
    startedAt,
    completedAt: completedAt as string | null,
    resultRecorded,
  };
}

function parseRecordList(value: unknown): GameRecord[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  const records: GameRecord[] = [];
  for (const item of value) {
    const record = parseRecord(item);
    if (!record || seen.has(record.id)) continue;
    seen.add(record.id);
    records.push(record);
  }
  return records;
}

/** Reads and validates the cached session, history, and pending sync queue from `localStorage`. */
export function readCache(): CacheRead {
  const storage = storageOrNull();
  if (!storage) return { data: emptyCache(), reset: false };
  let raw: string | null;
  try {
    raw = storage.getItem(CACHE_KEY);
  } catch {
    return { data: emptyCache(), reset: false };
  }
  if (!raw) return { data: emptyCache(), reset: false };

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    safeRemoveCache(storage);
    return { data: emptyCache(), reset: true };
  }

  if (!isObject(parsed) || parsed.version !== CACHE_VERSION) {
    safeRemoveCache(storage);
    return { data: emptyCache(), reset: true };
  }

  const session = parsed.session === null ? null : parseSession(parsed.session);
  const reset = parsed.session !== null && session === null;
  return {
    data: {
      version: CACHE_VERSION,
      session,
      history: parseRecordList(parsed.history),
      pending: parseRecordList(parsed.pending),
    },
    reset,
  };
}

/** Merges partial cache updates into `localStorage`. */
export function writeCache(data: Partial<CacheData>): boolean {
  const storage = storageOrNull();
  if (!storage) return false;
  const current = readCache().data;
  const next: CacheData = {
    version: CACHE_VERSION,
    session: data.session !== undefined ? data.session : current.session,
    history: data.history !== undefined ? data.history : current.history,
    pending: data.pending !== undefined ? data.pending : current.pending,
  };
  try {
    storage.setItem(CACHE_KEY, JSON.stringify(next));
    return true;
  } catch {
    return false;
  }
}

/** Clears the cached state from `localStorage`. */
export function clearCache(): void {
  safeRemoveCache(storageOrNull());
}

/** Inserts or replaces a record by `id`. */
export function upsertRecord(records: GameRecord[], record: GameRecord): GameRecord[] {
  const next = records.filter((item) => item.id !== record.id);
  next.push(record);
  return next;
}

/** Removes any record matching `id`. */
export function removeRecord(records: GameRecord[], id: string): GameRecord[] {
  return records.filter((item) => item.id !== id);
}

/** Merges two record lists while preserving `primary` entries and deduplicating by `id`. */
export function mergeRecords(primary: GameRecord[], extra: GameRecord[]): GameRecord[] {
  const merged = [...primary];
  const ids = new Set(primary.map((record) => record.id));
  for (const record of extra) {
    if (!ids.has(record.id)) {
      merged.push(record);
      ids.add(record.id);
    }
  }
  return merged;
}
