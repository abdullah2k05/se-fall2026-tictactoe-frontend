import type { GameState } from "@/lib/games/types";
import { advanceWinner, currentMatchFor, MIN_PLAYERS, type BracketMatch } from "./bracket";

/**
 * Pure tournament rules (REQ-TOUR-1, 2, 3, 5, 8, 9). No database access here so the
 * decision logic can be unit tested without MongoDB. The bracket maths stays in Aneeq's
 * `bracket.ts`; this file only decides whether an action is allowed and what should happen
 * after a game finishes.
 */
export type TournamentStatus = "open" | "running" | "finished" | "cancelled";

export type TournamentLike = {
  status?: string | null;
  maxPlayers?: number | null;
  players?: readonly unknown[] | null;
  startsAt?: Date | string | null;
  matches?: readonly unknown[] | null;
  requests?: readonly { user?: unknown; status?: string | null }[] | null;
};

export type TournamentActor = {
  _id?: unknown;
  isGuest?: boolean | null;
  role?: string | null;
};

export type RuleCheck =
  | { ok: true }
  | {
      ok: false;
      reason:
        | "GUEST"
        | "NOT_OPEN"
        | "STARTED"
        | "ALREADY_REGISTERED"
        | "ALREADY_REQUESTED"
        | "DECLINED"
        | "FULL"
        | "NOT_REGISTERED"
        | "TOO_FEW_PLAYERS"
        | "ALREADY_STARTED";
    };

function id(value: unknown): string | null {
  if (value === null || value === undefined) return null;
  return String(value);
}

function startTime(startsAt: Date | string | null | undefined): number | null {
  if (!startsAt) return null;
  const time = startsAt instanceof Date ? startsAt.getTime() : new Date(startsAt).getTime();
  return Number.isFinite(time) ? time : null;
}

function hasStarted(t: TournamentLike, now: Date): boolean {
  const time = startTime(t.startsAt);
  return time !== null && time <= now.getTime();
}

function isRegistered(t: TournamentLike, userId: string): boolean {
  return (t.players ?? []).some((player) => id(player) === userId);
}

/** The state of this user's request: accepted (in players), pending, declined or none. */
export function requestStatusOf(
  t: TournamentLike,
  userId: string | null | undefined,
): "none" | "pending" | "declined" | "accepted" {
  if (!userId) return "none";
  if (isRegistered(t, userId)) return "accepted";
  const request = (t.requests ?? []).find((entry) => id(entry.user) === userId);
  if (!request) return "none";
  return request.status === "declined" ? "declined" : "pending";
}

/** The tournament's organizer and the super admin may manage it; nobody else. */
export function canManageTournament(
  t: { createdBy?: unknown },
  actor: { _id?: unknown; role?: string | null },
): boolean {
  if (actor.role === "admin") return true;
  return actor.role === "organizer" && id(actor._id) !== null && id(t.createdBy) === id(actor._id);
}

/** Registration is open while the tournament is open, future and has a free seat. */
export function isRegistrationOpen(t: TournamentLike, now: Date = new Date()): boolean {
  const seats = t.players?.length ?? 0;
  return t.status === "open" && !hasStarted(t, now) && seats < (t.maxPlayers ?? Infinity);
}

/** Guests and anonymous users cannot join a tournament (REQ-TOUR-2, REQ-GUEST-*). */
export function canRegisterTournament(
  t: TournamentLike,
  actor: TournamentActor,
  now: Date = new Date(),
): RuleCheck {
  const userId = id(actor._id);
  if (actor.isGuest || userId === null) return { ok: false, reason: "GUEST" };
  if (t.status !== "open") return { ok: false, reason: "NOT_OPEN" };
  if (hasStarted(t, now)) return { ok: false, reason: "STARTED" };
  if (isRegistered(t, userId)) return { ok: false, reason: "ALREADY_REGISTERED" };
  const requested = requestStatusOf(t, userId);
  if (requested === "pending") return { ok: false, reason: "ALREADY_REQUESTED" };
  if (requested === "declined") return { ok: false, reason: "DECLINED" };
  if ((t.players?.length ?? 0) >= (t.maxPlayers ?? Infinity)) {
    return { ok: false, reason: "FULL" };
  }
  return { ok: true };
}

/** Withdrawal is only possible before the start, and only for a registered player. */
export function canWithdrawTournament(
  t: TournamentLike,
  actor: TournamentActor,
  now: Date = new Date(),
): RuleCheck {
  const userId = id(actor._id);
  if (actor.isGuest || userId === null) return { ok: false, reason: "GUEST" };
  if (t.status !== "open") return { ok: false, reason: "NOT_OPEN" };
  if (hasStarted(t, now)) return { ok: false, reason: "STARTED" };
  // A player can leave, and a player with a pending request can take the request back.
  if (!isRegistered(t, userId) && requestStatusOf(t, userId) !== "pending") {
    return { ok: false, reason: "NOT_REGISTERED" };
  }
  return { ok: true };
}

/** An admin can start once an open tournament has enough players and no bracket yet. */
export function canStartTournament(t: TournamentLike): RuleCheck {
  if (t.status !== "open") return { ok: false, reason: "NOT_OPEN" };
  if ((t.matches?.length ?? 0) > 0) return { ok: false, reason: "ALREADY_STARTED" };
  if ((t.players?.length ?? 0) < MIN_PLAYERS) {
    return { ok: false, reason: "TOO_FEW_PLAYERS" };
  }
  return { ok: true };
}

/** Splits the listing into the three groups shown on /tournaments. */
export function groupTournaments<T extends { status: string }>(
  items: T[],
): {
  upcoming: T[];
  running: T[];
  finished: T[];
} {
  const groups = { upcoming: [] as T[], running: [] as T[], finished: [] as T[] };
  for (const item of items) {
    if (item.status === "open") groups.upcoming.push(item);
    else if (item.status === "running") groups.running.push(item);
    else groups.finished.push(item);
  }
  return groups;
}

/** The winning player id of a finished game, or null for a draw/unfinished game. */
export function winnerIdFromGame(game: GameState): string | null {
  if (game.status !== "finished" || game.result === null || game.result === "draw") return null;
  return game.result === "X" ? game.playerX : game.playerO;
}

/** Finds the bracket match whose tournament game just finished. */
export function matchForGame(
  matches: readonly BracketMatch[],
  gameId: string,
): BracketMatch | undefined {
  return matches.find((match) => match.gameId === gameId);
}

export type TournamentResultPlan =
  | {
      kind: "ignore";
      reason: "NO_MATCH" | "ALREADY_RECORDED" | "NO_PAIR" | "NO_WINNER" | "STRANGER";
    }
  | { kind: "replay"; match: BracketMatch; players: [string, string] }
  | {
      kind: "advance";
      winner: string;
      match: BracketMatch;
      matches: BracketMatch[];
      champion: string | null;
      next: BracketMatch | null;
    };

/**
 * Decides what a finished tournament game means. A draw replays the same pairing; a win
 * advances through Aneeq's `advanceWinner` and identifies the next playable match, if any.
 */
export function planTournamentResult(
  matches: readonly BracketMatch[],
  game: GameState,
): TournamentResultPlan {
  const match = matchForGame(matches, game.id);
  if (!match) return { kind: "ignore", reason: "NO_MATCH" };
  if (match.winner) return { kind: "ignore", reason: "ALREADY_RECORDED" };

  if (game.result === "draw") {
    if (!match.a || !match.b) return { kind: "ignore", reason: "NO_PAIR" };
    return { kind: "replay", match, players: [match.a, match.b] };
  }

  const winner = winnerIdFromGame(game);
  if (!winner) return { kind: "ignore", reason: "NO_WINNER" };
  if (winner !== match.a && winner !== match.b) return { kind: "ignore", reason: "STRANGER" };

  const advanced = advanceWinner([...matches], match.round, match.index, winner);
  const next = advanced.champion ? null : currentMatchFor(advanced.matches, winner);
  return {
    kind: "advance",
    winner,
    match,
    matches: advanced.matches,
    champion: advanced.champion,
    next,
  };
}
