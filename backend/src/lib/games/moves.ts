import { Types, isValidObjectId } from "mongoose";
import { after } from "next/server";
import { ApiError } from "@/lib/api/errors";
import { connectToDatabase } from "@/lib/db/mongodb";
import type { Mark, MoveCheck } from "@/lib/game/engine";
import { Game } from "@/models/Game";
import { computerMoveUpdate, type ComputerGame } from "./ai-turn";
import {
  clockEnding,
  clockEndingUpdate,
  nextTurnDeadline,
  shouldTouchLastSeen,
  type ClockGame,
} from "./clock";
import { onGameFinished } from "./events";
import { presentGame, type GameUser } from "./service";
import { playCell, type TurnOptions, type TurnUpdate } from "./turn";
import type { GameState, StoredGame } from "./types";

/**
 * Playing a move and reading a game (REQ-GAME-5 to 9, REQ-DEV-2). The rules live in the pure
 * `decideMove`; `playMove` loads the game, asks `decideMove` what changes and saves the answer with
 * one atomic update, so two requests for the same turn can never both be applied.
 */

type MoveRejection = Extract<MoveCheck, { ok: false }>["reason"];

/** Readable messages for the engine's rejection reasons (REQ-GAME-7). */
export const MOVE_MESSAGES: Record<MoveRejection, string> = {
  GAME_OVER: "The game is already over.",
  OUT_OF_RANGE: "That cell does not exist.",
  CELL_TAKEN: "That cell is already taken.",
  NOT_YOUR_TURN: "It is not your turn.",
};

export type MoveGame = ComputerGame &
  ClockGame & {
    playerX?: { toString(): string } | null;
    playerO?: { toString(): string } | null;
  };

/** The seat of `userId` in the game, or null for a spectator. */
export function seatOf(game: Pick<MoveGame, "playerX" | "playerO">, userId: string): Mark | null {
  if (game.playerX?.toString() === userId) return "X";
  if (game.playerO?.toString() === userId) return "O";
  return null;
}

/**
 * Pure move rules. Returns the fields to save, or throws the ApiError the player should see:
 * FORBIDDEN for a non-player, CONFLICT for a game that has not started or a stale `version`,
 * INVALID_MOVE (with the engine's reason) for an illegal move. In a game against the computer the
 * computer's reply is included in the same update (REQ-AI-3).
 */
export function decideMove(
  game: MoveGame,
  userId: string,
  cell: number,
  version: number | undefined,
  options: TurnOptions & { rng?: () => number } = {},
): TurnUpdate {
  const mark = seatOf(game, userId);
  if (!mark) throw new ApiError("FORBIDDEN", "Only a player of this game can make a move.");
  if (game.status === "waiting") {
    throw new ApiError("CONFLICT", "The game has not started yet. Wait for your opponent.");
  }
  if (game.status !== "in_progress") {
    throw new ApiError("INVALID_MOVE", MOVE_MESSAGES.GAME_OVER, { reason: "GAME_OVER" });
  }
  if (version !== undefined && version !== (game.version ?? 0)) {
    throw new ApiError("CONFLICT", "The game has changed since you loaded it. Try again.");
  }

  const outcome = playCell(game, cell, mark, options);
  if (!outcome.ok) {
    throw new ApiError("INVALID_MOVE", MOVE_MESSAGES[outcome.reason], { reason: outcome.reason });
  }
  if (outcome.update.status !== "in_progress") return outcome.update;

  const reply = computerMoveUpdate({ ...game, ...outcome.update }, options);
  return reply ?? outcome.update;
}

/** A stored game as a plain object (read with `.lean()`, no Mongoose document overhead). */
type LoadedGame = MoveGame & { _id: Types.ObjectId; version?: number | null };

/** One quick read of the game, or 404. */
async function loadGame(gameId: string): Promise<LoadedGame> {
  if (!isValidObjectId(gameId)) throw new ApiError("NOT_FOUND", "Game not found.");
  await connectToDatabase();
  const game = await Game.findById(gameId).lean<LoadedGame>();
  if (!game) throw new ApiError("NOT_FOUND", "Game not found.");
  return game;
}

/** Runs `task` after the response has been sent, so the player does not wait for it. */
function later(task: () => Promise<unknown>): void {
  after(async () => {
    try {
      await task();
    } catch (error) {
      console.error("[games] background task failed:", error);
    }
  });
}

/** The version filter that matches only if nobody has moved since the game was loaded. */
function versionFilter(version: number) {
  // Games created before `version` existed have no such field; null matches a missing field.
  return version === 0 ? { $in: [0, null] } : version;
}

/**
 * Ends the game if its clock says so (timeout or disconnect, REQ-GAME-12, 14). The update is atomic
 * and conditional, so only one request ends the game and `onGameFinished` runs once.
 * Returns the finished game, or null when the game goes on.
 */
async function endByClock(
  game: LoadedGame,
  viewerId: string,
  now: Date,
): Promise<GameState | null> {
  const ending = clockEnding(game, now);
  if (!ending) return null;

  const ended = await Game.findOneAndUpdate(
    { _id: game._id, status: "in_progress", version: versionFilter(game.version ?? 0) },
    { $set: clockEndingUpdate(ending, now) },
    { new: true },
  ).lean<LoadedGame>();
  // Someone else ended it or moved first; show the game as it is now.
  const latest = ended ?? (await Game.findById(game._id).lean<LoadedGame>());
  if (!latest) return null;
  const state = await presentGame(latest as unknown as StoredGame, viewerId);
  if (ended) later(() => onGameFinished(state));
  return state;
}

/**
 * POST /games/{id}/moves. `user` may be a promise, so checking the account and loading the game
 * happen at the same time (one database round trip instead of two).
 */
export async function playMove(
  user: GameUser | Promise<GameUser>,
  gameId: string,
  cell: number,
  version?: number,
): Promise<GameState> {
  const [player, game] = await Promise.all([user, loadGame(gameId)]);
  const userId = player._id.toString();

  const ended = await endByClock(game, userId, new Date());
  if (ended && ended.status !== "in_progress") {
    throw new ApiError("CONFLICT", "Time is up: the game has already ended.", {
      reason: ended.finishedReason,
    });
  }

  const update = decideMove(game, userId, cell, version);
  const now = new Date();
  const mover = seatOf(game, userId) as Mark;
  if (update.turnDeadline && update.status === "in_progress") {
    update.turnDeadline = nextTurnDeadline(update.turnDeadline, game, update.turn);
  }

  // Matches only if nobody has moved since the game was loaded, so a double click or two requests
  // for the same turn cannot both be applied.
  const saved = await Game.findOneAndUpdate(
    { _id: game._id, status: "in_progress", version: versionFilter(game.version ?? 0) },
    // Playing a move also proves the player is here (walkover rule, REQ-TOUR-7).
    { $set: { ...(update as Record<string, unknown>), [`lastSeen.${mover}`]: now } },
    { new: true },
  ).lean<LoadedGame>();
  if (!saved) throw new ApiError("CONFLICT", "Another move was played first. Try again.");

  const state = await presentGame(saved as unknown as StoredGame, userId);
  // Statistics, levels and tournament brackets are updated after the answer is sent.
  if (state.status === "finished") later(() => onGameFinished(state));
  return state;
}

/**
 * GET /games/{id}: the full state for any logged-in viewer; `you` is null for spectators.
 * Reading also records that the player is still here and applies the clock (REQ-GAME-12, 14).
 * This is what the game screen polls, so it uses one database read in the normal case.
 */
export async function getGame(viewerId: string, gameId: string): Promise<GameState> {
  const game = await loadGame(gameId);
  const now = new Date();
  const viewer = seatOf(game, viewerId);

  if (
    viewer &&
    game.status === "in_progress" &&
    shouldTouchLastSeen(game.lastSeen?.[viewer], now)
  ) {
    later(() => Game.updateOne({ _id: game._id }, { $set: { [`lastSeen.${viewer}`]: now } }));
  }

  return (
    (await endByClock(game, viewerId, now)) ?? presentGame(game as unknown as StoredGame, viewerId)
  );
}

/**
 * Applies the clock to a game nobody may be watching, e.g. a tournament match where neither
 * player opened the game. Used when the bracket is read, so walkovers advance it (REQ-TOUR-7).
 */
export async function settleGameClock(gameId: string): Promise<void> {
  if (!isValidObjectId(gameId)) return;
  await connectToDatabase();
  const game = await Game.findById(gameId).lean<LoadedGame>();
  if (!game || game.status !== "in_progress") return;
  await endByClock(game, "", new Date());
}
