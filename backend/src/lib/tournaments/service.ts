import { Types, isValidObjectId, type HydratedDocument } from "mongoose";
import { ApiError } from "@/lib/api/errors";
import { connectToDatabase } from "@/lib/db/mongodb";
import { settleGameClock } from "@/lib/games/moves";
import { createOnlineGame } from "@/lib/games/service";
import type { GameState } from "@/lib/games/types";
import { Game } from "@/models/Game";
import { Tournament, type TournamentDoc } from "@/models/Tournament";
import { User } from "@/models/User";
import {
  findMatch,
  generateBracket,
  MIN_PLAYERS,
  playableMatches,
  type BracketMatch,
} from "./bracket";
import { sendJoinDecisionEmail, sendJoinRequestEmail, sendMatchReadyEmails } from "./notify";
import {
  canManageTournament,
  canRegisterTournament,
  canStartTournament,
  canWithdrawTournament,
  groupTournaments,
  isRegistrationOpen,
  planTournamentResult,
  requestStatusOf,
  type TournamentActor,
} from "./rules";
import type { CreateTournamentInput } from "./schemas";

/** API views of a tournament. The stored model itself is owned by Aneeq and is never rewritten. */
export type TournamentStatus = "open" | "running" | "finished" | "cancelled";
export type TournamentPlayer = { id: string; username: string; isGuest: boolean };
export type TournamentMatchView = BracketMatch & {
  aName: string | null;
  bName: string | null;
  winnerName: string | null;
};
export type RequestStatus = "none" | "pending" | "declined" | "accepted";
export type TournamentJoinRequest = {
  userId: string;
  username: string;
  email: string | null;
  status: "pending" | "declined";
  requestedAt: string;
};
/** Who is looking: used to show a player's own request and the organizer's request list. */
export type Viewer = { id: string; role?: string | null };
export type TournamentView = {
  id: string;
  name: string;
  status: TournamentStatus;
  maxPlayers: number;
  startsAt: string | null;
  createdAt: string;
  updatedAt: string;
  playerCount: number;
  registrationOpen: boolean;
  registered: boolean;
  requestStatus: RequestStatus;
  organizerName: string | null;
  /** True for the organizer who created the tournament and for the super admin. */
  canManage: boolean;
  /** Join requests; only filled in for someone who can manage the tournament. */
  requests: TournamentJoinRequest[];
  players: TournamentPlayer[];
  matches: TournamentMatchView[];
  champion: { id: string; name: string } | null;
};
export type TournamentSummary = {
  id: string;
  name: string;
  status: TournamentStatus;
  maxPlayers: number;
  startsAt: string | null;
  playerCount: number;
  registrationOpen: boolean;
  registered: boolean;
  requestStatus: RequestStatus;
  organizerName: string | null;
  championName: string | null;
};
export type TournamentList = {
  upcoming: TournamentSummary[];
  running: TournamentSummary[];
  finished: TournamentSummary[];
};

/** Mongoose's inferred schema type is not hydrated; route/service code needs the document methods. */
type TournamentRecord = HydratedDocument<TournamentDoc>;
type UserInfo = { username: string; isGuest: boolean; email: string | null };

async function abortTournamentGames(tournamentId: Types.ObjectId, now = new Date()): Promise<void> {
  await Game.updateMany(
    { tournament: tournamentId, status: { $in: ["waiting", "in_progress"] } },
    { $set: { status: "aborted", finishedAt: now, turnDeadline: null } },
  );
}

async function abortGames(gameIds: Types.ObjectId[], now = new Date()): Promise<void> {
  if (gameIds.length === 0) return;
  await Game.updateMany(
    { _id: { $in: gameIds }, status: { $in: ["waiting", "in_progress"] } },
    { $set: { status: "aborted", finishedAt: now, turnDeadline: null } },
  );
}

async function tournamentIsRunning(tournamentId: Types.ObjectId): Promise<boolean> {
  return (await Tournament.exists({ _id: tournamentId, status: "running" })) !== null;
}

function asId(value: unknown): string | null {
  if (value === null || value === undefined) return null;
  return String(value);
}

function toObjectId(id: string): Types.ObjectId {
  return new Types.ObjectId(id);
}

async function getTournamentDoc(id: string): Promise<TournamentRecord> {
  await connectToDatabase();
  if (!isValidObjectId(id)) throw new ApiError("NOT_FOUND", "Tournament not found.");
  const doc = await Tournament.findById(id);
  if (!doc) throw new ApiError("NOT_FOUND", "Tournament not found.");
  return doc;
}

/** Copies the stored subdocuments into the pure BracketMatch shape from bracket.ts. */
function bracketOf(doc: TournamentRecord): BracketMatch[] {
  return (doc.matches ?? []).map((match) => ({
    round: match.round,
    index: match.index,
    a: asId(match.a),
    b: asId(match.b),
    winner: asId(match.winner),
    gameId: asId(match.gameId),
    bye: match.bye ?? false,
  }));
}

async function userInfoFor(ids: (string | null | undefined)[]): Promise<Map<string, UserInfo>> {
  const unique = [...new Set(ids.filter((id): id is string => id !== null && id !== undefined))];
  if (unique.length === 0) return new Map();
  const users = await User.find({ _id: { $in: unique.map(toObjectId) } })
    .select("username isGuest email")
    .lean();
  return new Map(
    users.map((user) => [
      String(user._id),
      { username: user.username, isGuest: user.isGuest, email: user.email ?? null },
    ]),
  );
}

function isRegistered(doc: TournamentRecord, viewerId?: string | null): boolean {
  return viewerId ? (doc.players ?? []).some((id) => String(id) === viewerId) : false;
}

function ruleError(reason: string): ApiError {
  switch (reason) {
    case "GUEST":
      return new ApiError("FORBIDDEN", "Guests cannot join tournaments.");
    case "NOT_OPEN":
      return new ApiError("CONFLICT", "This tournament is not open.");
    case "STARTED":
      return new ApiError("CONFLICT", "This tournament has already started.");
    case "ALREADY_REQUESTED":
      return new ApiError("CONFLICT", "Your request is waiting for the organizer's answer.");
    case "DECLINED":
      return new ApiError("FORBIDDEN", "The organizer declined your request to join.");
    case "ALREADY_REGISTERED":
      return new ApiError("CONFLICT", "You are already registered for this tournament.");
    case "FULL":
      return new ApiError("CONFLICT", "This tournament is full.");
    case "NOT_REGISTERED":
      return new ApiError("CONFLICT", "You are not registered for this tournament.");
    case "TOO_FEW_PLAYERS":
      return new ApiError("CONFLICT", "At least two players are required to start.");
    case "ALREADY_STARTED":
      return new ApiError("CONFLICT", "This tournament has already been started.");
    default:
      return new ApiError("CONFLICT");
  }
}

function canManage(doc: TournamentRecord, viewer?: Viewer | null): boolean {
  return viewer ? canManageTournament(doc, { _id: viewer.id, role: viewer.role }) : false;
}

async function toView(doc: TournamentRecord, viewer?: Viewer | null): Promise<TournamentView> {
  const viewerId = viewer?.id ?? null;
  const matches = bracketOf(doc);
  const playerIds = (doc.players ?? []).map(String);
  const championId = asId(doc.champion);
  const manage = canManage(doc, viewer);
  const requests = manage && doc.status === "open" ? (doc.requests ?? []) : [];
  const info = await userInfoFor([
    ...playerIds,
    championId,
    asId(doc.createdBy),
    ...requests.map((request) => asId(request.user)),
    ...matches.flatMap((match) => [match.a, match.b, match.winner]),
  ]);
  const label = (id: string | null) => (id === null ? null : (info.get(id)?.username ?? "Player"));

  return {
    id: String(doc._id),
    name: doc.name,
    status: doc.status as TournamentStatus,
    maxPlayers: doc.maxPlayers,
    startsAt: doc.startsAt ? doc.startsAt.toISOString() : null,
    createdAt: doc.createdAt?.toISOString() ?? new Date(0).toISOString(),
    updatedAt: doc.updatedAt?.toISOString() ?? new Date(0).toISOString(),
    playerCount: playerIds.length,
    registrationOpen: isRegistrationOpen({
      status: doc.status,
      maxPlayers: doc.maxPlayers,
      players: playerIds,
      startsAt: doc.startsAt,
    }),
    registered: isRegistered(doc, viewerId),
    requestStatus: requestStatusOf(doc, viewerId),
    organizerName: label(asId(doc.createdBy)),
    canManage: manage,
    requests: requests.map((request) => {
      const userId = String(request.user);
      return {
        userId,
        username: info.get(userId)?.username ?? "Player",
        email: info.get(userId)?.email ?? null,
        status: request.status === "declined" ? ("declined" as const) : ("pending" as const),
        requestedAt: (request.createdAt ?? new Date(0)).toISOString(),
      };
    }),
    players: playerIds.map((id) => ({
      id,
      username: info.get(id)?.username ?? "Player",
      isGuest: info.get(id)?.isGuest ?? false,
    })),
    matches: matches.map((match) => ({
      ...match,
      aName: label(match.a),
      bName: label(match.b),
      winnerName: label(match.winner),
    })),
    champion: championId
      ? { id: championId, name: info.get(championId)?.username ?? "Player" }
      : null,
  };
}

async function toSummary(
  doc: TournamentRecord,
  viewerId: string | undefined,
  now: Date,
  info: Map<string, UserInfo>,
): Promise<TournamentSummary> {
  const championId = asId(doc.champion);
  const organizerId = asId(doc.createdBy);
  const playerIds = (doc.players ?? []).map(String);
  return {
    id: String(doc._id),
    name: doc.name,
    status: doc.status as TournamentStatus,
    maxPlayers: doc.maxPlayers,
    startsAt: doc.startsAt ? doc.startsAt.toISOString() : null,
    playerCount: playerIds.length,
    registrationOpen: isRegistrationOpen(
      {
        status: doc.status,
        maxPlayers: doc.maxPlayers,
        players: playerIds,
        startsAt: doc.startsAt,
      },
      now,
    ),
    registered: isRegistered(doc, viewerId),
    requestStatus: requestStatusOf(doc, viewerId),
    organizerName: organizerId ? (info.get(organizerId)?.username ?? null) : null,
    championName: championId ? (info.get(championId)?.username ?? "Player") : null,
  };
}

/** GET /tournaments: upcoming, running and finished tournaments (REQ-TOUR-2). */
export async function listTournaments(viewerId?: string): Promise<TournamentList> {
  await connectToDatabase();
  await processDueTournaments();
  const docs = await Tournament.find().sort({ createdAt: -1 });
  const now = new Date();
  // One lookup for every champion and organizer instead of one query per tournament.
  const info = await userInfoFor(docs.flatMap((doc) => [asId(doc.champion), asId(doc.createdBy)]));
  const summaries = await Promise.all(docs.map((doc) => toSummary(doc, viewerId, now, info)));
  return groupTournaments(summaries);
}

/** GET /tournaments/{id}: tournament details with the full bracket (REQ-TOUR-5). */
export async function getTournamentView(id: string, viewer?: Viewer): Promise<TournamentView> {
  let doc = await getTournamentDoc(id);
  if (isDue(doc)) {
    await autoStart(doc);
    doc = await getTournamentDoc(id);
  }
  if (doc.status === "running") await settleOpenMatches(doc);
  return toView(doc, viewer);
}

/**
 * Ends tournament games whose clock has run out even when nobody has them open, so a player who
 * never shows up loses by walkover and the bracket moves on (REQ-TOUR-7). The bracket itself is
 * advanced by onGameFinished, after the response, and shows on the next refresh.
 */
async function settleOpenMatches(doc: TournamentRecord): Promise<void> {
  const open = bracketOf(doc).filter((match) => match.gameId && !match.winner);
  await Promise.allSettled(open.map((match) => settleGameClock(match.gameId as string)));
}

function isDue(doc: { status?: string | null; startsAt?: Date | null }, now = new Date()) {
  return doc.status === "open" && !!doc.startsAt && doc.startsAt.getTime() <= now.getTime();
}

/**
 * Start time reached: start the bracket when at least two players were accepted, otherwise cancel.
 * Errors are logged and swallowed; a failed attempt leaves the tournament open for the next visit.
 */
async function autoStart(doc: TournamentRecord): Promise<void> {
  try {
    const id = String(doc._id);
    if ((doc.players?.length ?? 0) >= MIN_PLAYERS) await startTournament(id);
    else await cancelTournament(id);
  } catch (error) {
    console.error(
      "[tournament] auto-start failed:",
      error instanceof Error ? error.message : error,
    );
  }
}

/**
 * Starts or cancels every open tournament whose start time has passed (REQ-TOUR-4). It runs
 * whenever tournaments are read, and from the cron route, so no background worker is required.
 * Starting is atomic, so several visitors triggering it at once is safe.
 */
export async function processDueTournaments(): Promise<number> {
  await connectToDatabase();
  const due = await Tournament.find({ status: "open", startsAt: { $lte: new Date() } });
  for (const doc of due) await autoStart(doc);
  return due.length;
}

/** GET /organizer/tournaments: the tournaments this organizer created (the super admin sees all). */
export async function listManagedTournaments(viewer: Viewer): Promise<TournamentView[]> {
  await connectToDatabase();
  await processDueTournaments();
  const filter = viewer.role === "admin" ? {} : { createdBy: toObjectId(viewer.id) };
  const docs = await Tournament.find(filter).sort({ createdAt: -1 });
  return Promise.all(docs.map((doc) => toView(doc, viewer)));
}

function assertCanManage(doc: TournamentRecord, actor: Viewer): void {
  if (!canManage(doc, actor)) {
    throw new ApiError("FORBIDDEN", "Only the organizer of this tournament can do that.");
  }
}

/** POST /organizer/tournaments (REQ-TOUR-1). */
export async function createTournament(
  admin: { _id: { toString(): string }; role?: string | null },
  input: CreateTournamentInput,
): Promise<TournamentView> {
  await connectToDatabase();
  const startsAt = new Date(input.startsAt);
  if (!Number.isFinite(startsAt.getTime()) || startsAt.getTime() <= Date.now()) {
    throw new ApiError("VALIDATION_ERROR", "The start time must be in the future.");
  }
  const doc = await Tournament.create({
    name: input.name,
    maxPlayers: input.maxPlayers,
    startsAt,
    createdBy: toObjectId(admin._id.toString()),
  });
  return toView(doc, { id: admin._id.toString(), role: admin.role });
}

/**
 * POST /tournaments/{id}/register: asks the organizer to let the player in. Nobody enters the
 * bracket until the organizer accepts the request (see decideJoinRequest).
 */
export async function registerForTournament(
  actor: TournamentActor,
  id: string,
): Promise<TournamentView> {
  const doc = await getTournamentDoc(id);
  const check = canRegisterTournament(doc, actor);
  if (!check.ok) throw ruleError(check.reason);

  const userId = toObjectId(asId(actor._id) as string);
  const updated = await Tournament.findOneAndUpdate(
    {
      _id: doc._id,
      status: "open",
      players: { $ne: userId },
      "requests.user": { $ne: userId },
      $expr: { $lt: [{ $size: "$players" }, "$maxPlayers"] },
    },
    { $push: { requests: { user: userId, status: "pending", createdAt: new Date() } } },
    { new: true },
  );
  if (!updated) throw new ApiError("CONFLICT", "Registration is no longer open.");
  await sendJoinRequestEmail({
    tournamentName: updated.name,
    organizerId: asId(updated.createdBy),
    playerId: userId.toString(),
    pendingCount: (updated.requests ?? []).filter((r) => r.status === "pending").length,
  });
  return toView(updated as TournamentRecord, { id: userId.toString(), role: actor.role });
}

/** DELETE /tournaments/{id}/register: leave, or take back a pending request, before the start. */
export async function withdrawFromTournament(
  actor: TournamentActor,
  id: string,
): Promise<TournamentView> {
  const doc = await getTournamentDoc(id);
  const check = canWithdrawTournament(doc, actor);
  if (!check.ok) throw ruleError(check.reason);

  const userId = toObjectId(asId(actor._id) as string);
  const updated = await Tournament.findOneAndUpdate(
    { _id: doc._id, status: "open" },
    { $pull: { players: userId, requests: { user: userId } } },
    { new: true },
  );
  if (!updated) throw new ApiError("CONFLICT", "This tournament can no longer be changed.");
  return toView(updated as TournamentRecord, { id: userId.toString(), role: actor.role });
}

/**
 * POST /organizer/tournaments/{id}/requests/{userId}: the organizer accepts or declines a request,
 * for example after checking that the player belongs to the university. The player gets an email.
 */
export async function decideJoinRequest(
  actor: Viewer,
  id: string,
  playerId: string,
  decision: "accept" | "decline",
): Promise<TournamentView> {
  const doc = await getTournamentDoc(id);
  assertCanManage(doc, actor);
  if (doc.status !== "open") throw ruleError("NOT_OPEN");
  if (!isValidObjectId(playerId)) throw new ApiError("NOT_FOUND", "Request not found.");
  const userId = toObjectId(playerId);

  const pending = { $elemMatch: { user: userId, status: "pending" } };
  let updated: TournamentRecord | null;
  if (decision === "accept") {
    updated = await Tournament.findOneAndUpdate(
      {
        _id: doc._id,
        status: "open",
        requests: pending,
        $expr: { $lt: [{ $size: "$players" }, "$maxPlayers"] },
      },
      { $pull: { requests: { user: userId } }, $addToSet: { players: userId } },
      { new: true },
    );
    if (!updated) {
      const full = (doc.players?.length ?? 0) >= doc.maxPlayers;
      throw full
        ? ruleError("FULL")
        : new ApiError("NOT_FOUND", "That request is no longer pending.");
    }
  } else {
    updated = await Tournament.findOneAndUpdate(
      { _id: doc._id, status: "open", requests: pending },
      { $set: { "requests.$.status": "declined" } },
      { new: true },
    );
    if (!updated) throw new ApiError("NOT_FOUND", "That request is no longer pending.");
  }

  await sendJoinDecisionEmail({
    tournamentId: String(doc._id),
    tournamentName: doc.name,
    playerId,
    accepted: decision === "accept",
  });
  return toView(updated as TournamentRecord, actor);
}

/**
 * Creates a game for every match that has both players but no game yet. With byes a round-2
 * match can be ready straight away (e.g. 5 players), so round 1 alone is not enough.
 * Returns the new games so the caller can email the players once the bracket is saved.
 */
type CreatedGame = { round: number; gameId: string; players: [string, string] };

async function createMissingGames(
  matches: BracketMatch[],
  tournamentId: string,
): Promise<CreatedGame[]> {
  const created: CreatedGame[] = [];
  for (const match of playableMatches(matches)) {
    if (match.gameId) continue;
    const game = await createOnlineGame(match.a as string, match.b as string, { tournamentId });
    const stored = findMatch(matches, match.round, match.index);
    if (stored) stored.gameId = game.id;
    created.push({
      round: match.round,
      gameId: game.id,
      players: [match.a as string, match.b as string],
    });
  }
  return created;
}

/** Emails both players of every new game; a mail problem never fails the tournament. */
async function emailNewGames(
  created: CreatedGame[],
  tournamentId: string,
  tournamentName: string,
): Promise<void> {
  await Promise.allSettled(
    created.map((entry) => sendMatchReadyEmails({ tournamentId, tournamentName, ...entry })),
  );
}

/** POST /organizer/tournaments/{id}/start: generate the bracket and create every ready game. */
export async function startTournament(id: string, actor?: Viewer): Promise<TournamentView> {
  const doc = await getTournamentDoc(id);
  // Without an actor this is the automatic start at the start time; people must own the tournament.
  if (actor) assertCanManage(doc, actor);
  const check = canStartTournament(doc);
  if (!check.ok) throw ruleError(check.reason);

  let matches: BracketMatch[];
  try {
    matches = generateBracket((doc.players ?? []).map(String));
  } catch (error) {
    throw new ApiError(
      "CONFLICT",
      error instanceof Error ? error.message : "The bracket could not be created.",
    );
  }

  const tournamentId = String(doc._id);
  const created = await createMissingGames(matches, tournamentId);
  const createdGameIds = created.map((entry) => toObjectId(entry.gameId));

  const started = await Tournament.findOneAndUpdate(
    { _id: doc._id, status: "open", matches: { $size: 0 } },
    { $set: { matches: matches as unknown as TournamentDoc["matches"], status: "running" } },
    { new: true },
  );
  if (!started) {
    await abortGames(createdGameIds);
    throw new ApiError("CONFLICT", "This tournament was already started or cancelled.");
  }
  await emailNewGames(created, tournamentId, doc.name);
  return toView(started as TournamentRecord, actor);
}

/** POST /organizer/tournaments/{id}/cancel: cancel an active tournament and abort its open matches. */
export async function cancelTournament(
  id: string,
  actor?: Viewer,
  now = new Date(),
): Promise<TournamentView> {
  const doc = await getTournamentDoc(id);
  if (actor) assertCanManage(doc, actor);
  const cancelled = await Tournament.findOneAndUpdate(
    { _id: doc._id, status: { $in: ["open", "running"] } },
    { $set: { status: "cancelled" } },
    { new: true },
  );
  if (!cancelled) {
    throw new ApiError("CONFLICT", "Only an upcoming or running tournament can be cancelled.");
  }

  await abortTournamentGames(doc._id, now);
  return toView(cancelled as TournamentRecord, actor);
}

/**
 * Called by onGameFinished for games carrying a tournamentId. A draw creates a replay with the
 * same pair; a win uses Aneeq's `advanceWinner` and starts the next match or records the champion.
 */
export async function recordTournamentResult(game: GameState): Promise<void> {
  if (!game.tournamentId) return;
  await connectToDatabase();
  if (!isValidObjectId(game.tournamentId)) return;

  const doc = await Tournament.findById(game.tournamentId);
  if (!doc || doc.status !== "running") return;

  const matches = bracketOf(doc);
  const plan = planTournamentResult(matches, game);
  if (plan.kind === "ignore") return;

  const tournamentId = String(doc._id);
  if (plan.kind === "replay") {
    const replay = await createOnlineGame(plan.players[0], plan.players[1], { tournamentId });
    if (!(await tournamentIsRunning(doc._id))) {
      await abortTournamentGames(doc._id);
      return;
    }
    const target = findMatch(matches, plan.match.round, plan.match.index);
    if (target) target.gameId = replay.id;
    const saved = await Tournament.updateOne(
      { _id: doc._id, status: "running" },
      { $set: { matches: matches as unknown as TournamentDoc["matches"] } },
    );
    if (saved.matchedCount === 0) await abortTournamentGames(doc._id);
    return;
  }

  if (plan.kind === "advance") {
    // Any match that just became ready needs a game, not only the winner's next one.
    const created = await createMissingGames(plan.matches, tournamentId);
    if (created.length > 0 && !(await tournamentIsRunning(doc._id))) {
      await abortTournamentGames(doc._id);
      return;
    }
    const update: Record<string, unknown> = {
      matches: plan.matches as unknown as TournamentDoc["matches"],
    };
    if (plan.champion) {
      update.champion = toObjectId(plan.champion);
      update.status = "finished";
    }
    const saved = await Tournament.updateOne({ _id: doc._id, status: "running" }, { $set: update });
    if (saved.matchedCount === 0) {
      await abortTournamentGames(doc._id);
      return;
    }
    await emailNewGames(created, tournamentId, doc.name);
  }
}
