import { z } from "zod";
import type { Board, Mark } from "@/lib/game/engine";

/**
 * Request and response shapes of the /api/v1/games endpoints (REQ-DEV-1, REQ-DEV-2).
 * They follow the Game model in src/models/Game.ts. Routes build responses with `toGameState`
 * and the frontend reads them with `apiFetch<GameState>`, so both sides share one definition.
 *
 * The fields added in Sprint 4 (players, version, deadline, tournament id, ...) complete the
 * shared contract. The original playerX/playerO fields are kept for existing clients; new code
 * should read `players` and `you` instead.
 */
export type GameMode = "online" | "ai" | "local";
export type GameStatus = "waiting" | "in_progress" | "finished" | "aborted";
export type GameResult = Mark | "draw";
export type Difficulty = "easy" | "medium" | "hard";
export type FinishedReason = "line" | "draw" | "resign" | "timeout" | "disconnect" | "walkover";

export type PlayerInfo = {
  id: string | null;
  name: string;
  level: number | null;
  isComputer: boolean;
};

/** Response of GET /games/{id} and of every call that changes a game. */
export type GameState = {
  id: string;
  mode: Exclude<GameMode, "local">;
  /** Invite code, set for online games (REQ-GAME-3). */
  code: string | null;
  board: Board;
  /** Mark that moves next. */
  turn: Mark;
  startMark: Mark;
  status: GameStatus;
  /** Set once the status is "finished". */
  result: GameResult | null;
  winningLine: number[] | null;
  /** User ids of the two players. playerO is null until someone joins. */
  playerX: string | null;
  playerO: string | null;
  /** Both seats with profile details; a null seat is empty (online) or the computer (ai). */
  players: { X: PlayerInfo | null; O: PlayerInfo | null };
  /** Seat of the player who made this request, or null for a spectator. */
  you: Mark | null;
  aiDifficulty: Difficulty | null;
  /** Why the game ended, if it has ended. */
  finishedReason: FinishedReason | null;
  /** Number of moves played; the client sends it back with every move. */
  version: number;
  /** ISO timestamp by which the next move is due, when one is set. */
  turnDeadline: string | null;
  tournamentId: string | null;
  /** ISO timestamp of the last change. */
  updatedAt: string;
};

/** POST /games: online invite game or AI game. `mark` is the legacy alias for `playAs`. */
export const createGameSchema = z.object({
  mode: z.enum(["online", "ai"]),
  aiDifficulty: z.enum(["easy", "medium", "hard"]).optional(),
  playAs: z.enum(["X", "O"]).optional(),
  mark: z.enum(["X", "O"]).optional(),
});

/** POST /games/join: the code is normalized by the service before lookup. */
export const joinGameSchema = z.object({ code: z.string().min(1) });

/** A move carries the client's game version so stale or double clicks are rejected. */
export const moveSchema = z.object({
  cell: z.number().int().min(0).max(8),
  version: z.number().int().min(0).optional(),
});

export type CreateGameRequest = z.infer<typeof createGameSchema>;
export type JoinGameRequest = z.infer<typeof joinGameSchema>;
export type MoveRequest = z.infer<typeof moveSchema>;

/** A game that has ended with a result. Stats and levels are calculated from these. */
export type FinishedGame = GameState & { status: "finished"; result: GameResult };

/** True when nothing more can happen in the game, so polling can stop. */
export function isFinished(game: Pick<GameState, "status">): boolean {
  return game.status === "finished" || game.status === "aborted";
}

export function isFinishedGame(game: GameState): game is FinishedGame {
  return game.status === "finished" && game.result !== null;
}

/** The parts of a stored game that `toGameState` reads. Matches the Game model. */
export type StoredGame = {
  _id: { toString(): string };
  mode: Exclude<GameMode, "local">;
  code?: string | null;
  board: (Mark | null)[];
  turn?: Mark | null;
  startMark?: Mark | null;
  status?: GameStatus | null;
  result?: GameResult | null;
  winningLine?: number[] | null;
  playerX?: { toString(): string } | null;
  playerO?: { toString(): string } | null;
  aiDifficulty?: Difficulty | null;
  updatedAt?: Date | null;
  version?: number | null;
  finishedReason?: FinishedReason | null;
  turnDeadline?: Date | null;
  tournament?: { toString(): string } | null;
  playerXInfo?: PlayerInfo | null;
  playerOInfo?: PlayerInfo | null;
};

/** Maps a stored game to the shared API state. `viewerId` fills in the `you` field. */
export function toGameState(doc: StoredGame, viewerId?: string | null): GameState {
  const xId = doc.playerX?.toString() ?? null;
  const oId = doc.playerO?.toString() ?? null;
  const infoFor = (mark: Mark, id: string | null, info: PlayerInfo | null | undefined) => {
    if (info) return info;
    if (id !== null) {
      return { id, name: "Player", level: null, isComputer: false };
    }
    return doc.mode === "ai"
      ? { id: null, name: `Computer (${mark})`, level: null, isComputer: true }
      : null;
  };

  return {
    id: doc._id.toString(),
    mode: doc.mode,
    code: doc.code ?? null,
    board: [...doc.board],
    turn: doc.turn ?? "X",
    startMark: doc.startMark ?? "X",
    status: doc.status ?? "waiting",
    result: doc.result ?? null,
    winningLine: doc.winningLine ? [...doc.winningLine] : null,
    playerX: xId,
    playerO: oId,
    players: {
      X: infoFor("X", xId, doc.playerXInfo),
      O: infoFor("O", oId, doc.playerOInfo),
    },
    you: viewerId ? (viewerId === xId ? "X" : viewerId === oId ? "O" : null) : null,
    aiDifficulty: doc.aiDifficulty ?? null,
    finishedReason: doc.finishedReason ?? null,
    version: doc.version ?? 0,
    turnDeadline: doc.turnDeadline?.toISOString() ?? null,
    tournamentId: doc.tournament?.toString() ?? null,
    updatedAt: (doc.updatedAt ?? new Date(0)).toISOString(),
  };
}
