import type {
  BoardSize,
  GameRecord,
  GameStatus,
  Move,
  Session,
  Symbol,
  WinningLine,
} from '../domain/types';
import { isBoardSize, isGameMode, isGameStatus, isSymbol } from '../domain/types';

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

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function parseMove(value: unknown, boardSize: BoardSize): Move | null {
  if (!isObject(value)) return null;
  const { index, row, col, symbol } = value;
  if (typeof index !== 'number' || !Number.isInteger(index) || index < 0 || index >= boardSize * boardSize) return null;
  if (typeof row !== 'number' || typeof col !== 'number') return null;
  if (!isSymbol(symbol)) return null;
  return { index, row, col, symbol };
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
  if (typeof id !== 'string' || id.length === 0) return null;
  if (!isBoardSize(boardSize) || !isGameMode(mode)) return null;
  if (result !== 'win' && result !== 'draw') return null;
  if (winner !== null && !isSymbol(winner)) return null;
  if (!isSymbol(humanSymbol)) return null;
  if (aiSymbol !== null && !isSymbol(aiSymbol)) return null;
  if (typeof completedAt !== 'string' || Number.isNaN(Date.parse(completedAt))) return null;
  if (!Array.isArray(moves)) return null;
  const parsedMoves = moves.map((move) => parseMove(move, boardSize));
  if (parsedMoves.some((move) => move === null)) return null;

  return {
    id,
    idempotencyKey: typeof idempotencyKey === 'string' && idempotencyKey.length > 0 ? idempotencyKey : id,
    boardSize,
    mode,
    result,
    winner: winner as Symbol | null,
    humanSymbol,
    aiSymbol: aiSymbol as Symbol | null,
    completedAt,
    moves: parsedMoves as Move[],
    pending: pending === true,
  };
}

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
  if (typeof id !== 'string' || id.length === 0) return null;
  if (!isGameMode(mode) || !isBoardSize(boardSize)) return null;
  if (!isSymbol(humanSymbol) || !isSymbol(activeSymbol)) return null;
  if (aiSymbol !== null && !isSymbol(aiSymbol)) return null;
  if (!Array.isArray(board) || board.length !== boardSize * boardSize) return null;
  if (!board.every((cell) => cell === null || isSymbol(cell))) return null;
  if (!isGameStatus(status)) return null;
  if (!Array.isArray(moves)) return null;
  const parsedMoves = moves.map((move) => parseMove(move, boardSize));
  if (parsedMoves.some((move) => move === null)) return null;
  const parsedLine = winningLine === null ? null : parseWinningLine(winningLine);
  if (winningLine !== null && parsedLine === null) return null;
  if (winner !== null && !isSymbol(winner)) return null;
  if (typeof version !== 'number' || !Number.isInteger(version)) return null;
  if (typeof startedAt !== 'string' || Number.isNaN(Date.parse(startedAt))) return null;
  if (completedAt !== null && (typeof completedAt !== 'string' || Number.isNaN(Date.parse(completedAt)))) return null;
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
    moves: parsedMoves as Move[],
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
    try {
      storage.removeItem(CACHE_KEY);
    } catch {
      // ignore unavailable storage
    }
    return { data: emptyCache(), reset: true };
  }

  if (!isObject(parsed) || parsed.version !== CACHE_VERSION) {
    try {
      storage.removeItem(CACHE_KEY);
    } catch {
      // ignore unavailable storage
    }
    return { data: emptyCache(), reset: true };
  }

  let reset = false;
  const session = parsed.session === null ? null : parseSession(parsed.session);
  if (parsed.session !== null && session === null) reset = true;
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

export function clearCache(): void {
  const storage = storageOrNull();
  try {
    storage?.removeItem(CACHE_KEY);
  } catch {
    // ignore unavailable storage
  }
}

export function upsertRecord(records: GameRecord[], record: GameRecord): GameRecord[] {
  const next = records.filter((item) => item.id !== record.id);
  next.push(record);
  return next;
}

export function removeRecord(records: GameRecord[], id: string): GameRecord[] {
  return records.filter((item) => item.id !== id);
}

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
