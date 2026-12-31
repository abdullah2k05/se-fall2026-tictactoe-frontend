import { Types, isValidObjectId } from "mongoose";
import { ApiError } from "@/lib/api/errors";
import { connectToDatabase } from "@/lib/db/mongodb";
import { generateGameCode, normalizeGameCode } from "@/lib/game/code";
import {
  createEmptyBoard,
  nextStartingMark,
  otherMark,
  type Mark,
  type StartedGame,
} from "@/lib/game/engine";
import { Game, type GameDoc } from "@/models/Game";
import { applyComputerMove } from "./ai-turn";
import { onGameFinished } from "./events";
import { playerInfos } from "./players";
import { SHOW_UP_MS } from "./clock";
import { TURN_DURATION_MS } from "./turn";
import { toGameState, type CreateGameRequest, type GameState, type StoredGame } from "./types";

/** Bounded retries so a clash cannot keep a request alive forever (REQ-GAME-3). */
export const MAX_CODE_ATTEMPTS = 10;
export { TURN_DURATION_MS };

/** Minimal shape of the user document returned by `requireUser()`. */
export type GameUser = {
  _id: { toString(): string };
  username: string;
  stats?: { wins?: number } | null;
};

type GameLike = { status?: string | null; playerX?: unknown; playerO?: unknown };

function idOf(value: unknown): string | null {
  if (value === null || value === undefined) return null;
  return String(value);
}

async function nextStarterFor(filter: Record<string, unknown>): Promise<Mark> {
  const last = await Game.findOne({ ...filter, status: { $ne: "waiting" } })
    .select("startMark moves.mark turn")
    .sort({ createdAt: -1, _id: -1 })
    .lean<StartedGame | null>();
  return nextStartingMark(last ?? {});
}

export function nextStarterForAi(userId: string): Promise<Mark> {
  const id = new Types.ObjectId(userId);
  return nextStarterFor({ mode: "ai", $or: [{ playerX: id }, { playerO: id }] });
}

export function nextStarterForPair(
  a: string | { toString(): string },
  b: string | { toString(): string },
): Promise<Mark> {
  const x = new Types.ObjectId(a.toString());
  const o = new Types.ObjectId(b.toString());
  return nextStarterFor({
    mode: "online",
    $or: [
      { playerX: x, playerO: o },
      { playerX: o, playerO: x },
    ],
  });
}

/** Creator's mark and the opponent's mark; `playAs` wins over the legacy `mark`. */
export function chooseSeat(input: { playAs?: Mark | null; mark?: Mark | null } = {}): {
  creator: Mark;
  opponent: Mark;
} {
  const creator = input.playAs ?? input.mark ?? "X";
  return { creator, opponent: otherMark(creator) };
}

/** Generates a code, retrying while it is already taken. */
export async function uniqueGameCode(
  exists: (code: string) => Promise<boolean> | boolean,
  generate: () => string = generateGameCode,
  attempts = MAX_CODE_ATTEMPTS,
): Promise<string> {
  for (let attempt = 0; attempt < attempts; attempt++) {
    const code = generate();
    if (!(await exists(code))) return code;
  }
  throw new ApiError("CONFLICT", "Could not generate a unique game code. Please try again.");
}

export type JoinCheck =
  { ok: true; seat: Mark } | { ok: false; reason: "ALREADY_JOINED" | "FULL" | "NOT_WAITING" };

/** Pure join rules: the user must be new, the game waiting, and one seat empty. */
export function canJoinGame(game: GameLike, userId: string): JoinCheck {
  const x = idOf(game.playerX);
  const o = idOf(game.playerO);
  if (x === userId || o === userId) return { ok: false, reason: "ALREADY_JOINED" };
  if (game.status !== "waiting") return { ok: false, reason: "NOT_WAITING" };
  if (x === null) return { ok: true, seat: "X" };
  if (o === null) return { ok: true, seat: "O" };
  return { ok: false, reason: "FULL" };
}

export type ResignCheck =
  { ok: true; mark: Mark } | { ok: false; reason: "NOT_A_PLAYER" | "NOT_IN_PROGRESS" };

/** Pure resignation rules: only a player of an in-progress game may resign. */
export function canResign(game: GameLike, userId: string): ResignCheck {
  const mark: Mark | null =
    idOf(game.playerX) === userId ? "X" : idOf(game.playerO) === userId ? "O" : null;
  if (mark === null) return { ok: false, reason: "NOT_A_PLAYER" };
  if (game.status !== "in_progress") return { ok: false, reason: "NOT_IN_PROGRESS" };
  return { ok: true, mark };
}

/** The atomic update applied when a player resigns: the other player wins (REQ-GAME-11). */
export function resignation(mark: Mark, now: Date = new Date()) {
  return {
    status: "finished" as const,
    result: otherMark(mark),
    finishedReason: "resign" as const,
    finishedAt: now,
  };
}

export async function presentGame(
  game: StoredGame | GameDoc,
  viewerId?: string,
): Promise<GameState> {
  // A hydrated Mongoose document keeps its fields behind getters, so spreading it below would lose
  // `_id`, `board` and the rest. Turn it into a plain object first.
  const plain =
    typeof (game as { toObject?: unknown }).toObject === "function"
      ? (game as unknown as { toObject(): unknown }).toObject()
      : game;
  // Mongoose infers enum fields as plain strings; the runtime values are the literal union.
  const stored = plain as StoredGame;
  const [playerXInfo, playerOInfo] = await playerInfos([
    idOf(stored.playerX),
    idOf(stored.playerO),
  ]);
  return toGameState({ ...stored, playerXInfo, playerOInfo }, viewerId);
}

/** Finds a game by id or answers 404. Also used by Aneeq's move service. */
export async function getGameOrThrow(id: string): Promise<GameDoc> {
  await connectToDatabase();
  if (!isValidObjectId(id)) throw new ApiError("NOT_FOUND", "Game not found.");
  const game = await Game.findById(id);
  if (!game) throw new ApiError("NOT_FOUND", "Game not found.");
  return game;
}

function codeIsTaken(code: string): Promise<boolean> {
  return Game.exists({ code }).then((found) => found !== null);
}

/** POST /games: an online invite game (waiting) or an AI game (already running). */
export async function createGame(user: GameUser, input: CreateGameRequest): Promise<GameState> {
  await connectToDatabase();
  const { creator, opponent } = chooseSeat(input);
  const online = input.mode === "online";
  const code = online ? await uniqueGameCode(codeIsTaken) : undefined;
  const startMark = online ? "X" : await nextStarterForAi(user._id.toString());

  const game = new Game({
    mode: input.mode,
    code,
    playerX: creator === "X" ? new Types.ObjectId(user._id.toString()) : undefined,
    playerO: creator === "O" ? new Types.ObjectId(user._id.toString()) : undefined,
    aiDifficulty: online ? undefined : (input.aiDifficulty ?? "medium"),
    board: createEmptyBoard(),
    moves: [],
    turn: startMark,
    startMark,
    status: online ? "waiting" : "in_progress",
    version: 0,
    turnDeadline: online ? undefined : new Date(Date.now() + TURN_DURATION_MS),
  });
  await game.save();

  if (!online && opponent === startMark) {
    if (applyComputerMove(game)) await game.save();
  }

  return presentGame(game, user._id.toString());
}

/** POST /games/join: fills the empty seat of a waiting game. */
export async function joinGame(user: GameUser, code: string): Promise<GameState> {
  const normalized = normalizeGameCode(code);
  if (normalized === null) throw new ApiError("NOT_FOUND", "No game with that code.");

  await connectToDatabase();
  const game = await Game.findOne({ code: normalized });
  if (!game) throw new ApiError("NOT_FOUND", "No game with that code.");

  const userId = user._id.toString();
  const check = canJoinGame(game, userId);
  if (!check.ok) {
    const message =
      check.reason === "ALREADY_JOINED"
        ? "You are already in this game."
        : check.reason === "FULL"
          ? "This game is full."
          : "This game is not accepting players.";
    throw new ApiError("CONFLICT", message);
  }

  const id = new Types.ObjectId(userId);
  if (check.seat === "X") game.playerX = id;
  else game.playerO = id;
  const startMark = await nextStarterForPair(game.playerX ?? id, game.playerO ?? id);
  game.startMark = startMark;
  game.turn = startMark;
  game.status = "in_progress";
  game.turnDeadline = new Date(Date.now() + TURN_DURATION_MS);
  await game.save();

  return presentGame(game, userId);
}

/** Creates a ready-to-play online game for two known users (quick match and tournaments). */
export async function startOnlineGame(
  playerXId: string | { toString(): string },
  playerOId: string | { toString(): string },
  opts: { tournamentId?: string } = {},
): Promise<GameState> {
  await connectToDatabase();
  const x = new Types.ObjectId(playerXId.toString());
  const o = new Types.ObjectId(playerOId.toString());
  const startMark = await nextStarterForPair(x, o);
  // Tournament players are told by email, so they get a few minutes to open the game (REQ-TOUR-7).
  const showUpBy = opts.tournamentId ? new Date(Date.now() + SHOW_UP_MS) : undefined;
  const game = await Game.create({
    mode: "online",
    code: await uniqueGameCode(codeIsTaken),
    playerX: x,
    playerO: o,
    // The schema stores cells as String; null means an empty cell (see the model default).
    board: createEmptyBoard() as string[],
    moves: [],
    turn: startMark,
    startMark,
    status: "in_progress",
    version: 0,
    turnDeadline: showUpBy ?? new Date(Date.now() + TURN_DURATION_MS),
    showUpBy,
    tournament: opts.tournamentId ? new Types.ObjectId(opts.tournamentId) : undefined,
  });

  return presentGame(game, x.toString());
}

/** Tournament code uses this name; `startOnlineGame` remains the shared contract. */
export const createOnlineGame = startOnlineGame;

/** POST /games/{id}/resign: atomically ends the game and fires the finished hook once. */
export async function resignGame(user: GameUser, id: string): Promise<GameState> {
  await connectToDatabase();
  const game = await getGameOrThrow(id);
  const userId = user._id.toString();
  const check = canResign(game, userId);
  if (!check.ok) {
    throw new ApiError(
      check.reason === "NOT_A_PLAYER" ? "FORBIDDEN" : "CONFLICT",
      check.reason === "NOT_A_PLAYER"
        ? "Only a player of this game may resign."
        : "Only an in-progress game can be resigned.",
    );
  }

  // The status filter makes the transition atomic: exactly one request can win this update.
  const updated = await Game.findOneAndUpdate(
    { _id: new Types.ObjectId(id), status: "in_progress" },
    { $set: resignation(check.mark) },
    { new: true },
  );
  if (!updated) throw new ApiError("CONFLICT", "The game has already finished.");

  const state = await presentGame(updated, userId);
  await onGameFinished(state);
  return state;
}
