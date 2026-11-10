export type Symbol = 'X' | 'O';
export type BoardSize = 3 | 4;
export type GameMode = 'friend' | 'ai';
export type GameStatus = 'SETUP' | 'ACTIVE' | 'WON' | 'DRAW' | 'CANCELLED';

export type Cell = Symbol | null;
export type Board = readonly Cell[];

export interface Position {
  row: number;
  col: number;
}

export interface Move extends Position {
  index: number;
  symbol: Symbol;
}

export interface WinningLine {
  indices: readonly number[];
  symbol: Symbol;
}

export interface GameConfig {
  mode: GameMode;
  boardSize: BoardSize;
  humanSymbol: Symbol;
}

export interface Session {
  id: string;
  mode: GameMode;
  boardSize: BoardSize;
  humanSymbol: Symbol;
  aiSymbol: Symbol | null;
  board: Board;
  activeSymbol: Symbol;
  status: GameStatus;
  moves: Move[];
  winningLine: WinningLine | null;
  winner: Symbol | null;
  version: number;
  startedAt: string;
  completedAt: string | null;
  resultRecorded: boolean;
}

export type GameResult = 'win' | 'draw';

export interface GameRecord {
  id: string;
  idempotencyKey: string;
  boardSize: BoardSize;
  mode: GameMode;
  result: GameResult;
  winner: Symbol | null;
  humanSymbol: Symbol;
  aiSymbol: Symbol | null;
  completedAt: string;
  moves: Move[];
  pending?: boolean;
}

export interface Statistics {
  played: number;
  wins: number;
  losses: number;
  draws: number;
  winRate: number;
  bySymbol: Record<Symbol, { played: number; wins: number; losses: number; draws: number; winRate: number }>;
}

export interface HistoryResult {
  records: GameRecord[];
  source: 'server' | 'cache' | 'local';
  complete: boolean;
}

export const DEFAULT_CONFIG: GameConfig = {
  mode: 'friend',
  boardSize: 3,
  humanSymbol: 'X',
};

export function opponentOf(symbol: Symbol): Symbol {
  return symbol === 'X' ? 'O' : 'X';
}

export function isBoardSize(value: unknown): value is BoardSize {
  return value === 3 || value === 4;
}

export function isSymbol(value: unknown): value is Symbol {
  return value === 'X' || value === 'O';
}

export function isGameMode(value: unknown): value is GameMode {
  return value === 'friend' || value === 'ai';
}

export function isGameStatus(value: unknown): value is GameStatus {
  return value === 'SETUP' || value === 'ACTIVE' || value === 'WON' || value === 'DRAW' || value === 'CANCELLED';
}
