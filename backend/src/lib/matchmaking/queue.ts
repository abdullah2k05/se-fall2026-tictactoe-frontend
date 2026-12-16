import { Types } from "mongoose";
import { connectToDatabase } from "@/lib/db/mongodb";
import { levelFromWins } from "@/lib/game/level";
import { Game } from "@/models/Game";
import { QueueEntry } from "@/models/QueueEntry";
import { startOnlineGame } from "@/lib/games/service";

export const QUEUE_CLAIM_TIMEOUT_MS = 15_000;

export type QueueResponse = { status: "idle" | "waiting" } | { status: "matched"; gameId: string };

export type QueueEntryState = {
  id: string;
  user: string;
  matchedGame: string | null;
  createdAt: Date;
};

export function isOlderQueueEntry(
  candidate: Pick<QueueEntryState, "id" | "createdAt">,
  requester: Pick<QueueEntryState, "id" | "createdAt">,
): boolean {
  const ageDifference = candidate.createdAt.getTime() - requester.createdAt.getTime();
  return ageDifference < 0 || (ageDifference === 0 && candidate.id < requester.id);
}

export function isQueueClaimStale(createdAt: Date, now = Date.now()): boolean {
  return now - createdAt.getTime() >= QUEUE_CLAIM_TIMEOUT_MS;
}

export function getQueueResponse(
  entry: QueueEntryState | null,
  gameExists: boolean,
): QueueResponse {
  if (!entry) return { status: "idle" };
  if (entry.matchedGame && gameExists) {
    return { status: "matched", gameId: entry.matchedGame };
  }
  return { status: "waiting" };
}

type MatchmakingUser = {
  _id: { toString(): string };
  id: string;
  stats?: { wins?: number } | null;
};

type StoredQueueEntry = {
  _id: Types.ObjectId;
  user: Types.ObjectId;
  level: number;
  matchedGame: Types.ObjectId | null;
  createdAt: Date;
};

function toQueueEntryState(entry: StoredQueueEntry): QueueEntryState {
  return {
    id: entry._id.toString(),
    user: entry.user.toString(),
    matchedGame: entry.matchedGame?.toString() ?? null,
    createdAt: entry.createdAt,
  };
}

async function releaseClaim(
  userId: Types.ObjectId,
  token: Types.ObjectId,
  createdAt: Date,
): Promise<void> {
  await QueueEntry.updateOne(
    { user: userId, matchedGame: token },
    { $set: { matchedGame: null, createdAt } },
  );
}

export async function getMatchmakingStatus(userId: string): Promise<QueueResponse> {
  await connectToDatabase();
  const userObjectId = new Types.ObjectId(userId);
  const entry = (await QueueEntry.findOne({
    user: userObjectId,
  }).lean()) as StoredQueueEntry | null;
  if (!entry) return { status: "idle" };
  if (!entry.matchedGame) return { status: "waiting" };

  const gameExists = await Game.exists({ _id: entry.matchedGame });
  const response = getQueueResponse(toQueueEntryState(entry), gameExists !== null);

  if (response.status === "matched") {
    await QueueEntry.deleteOne({ user: userObjectId, matchedGame: entry.matchedGame });
    return response;
  }

  if (isQueueClaimStale(entry.createdAt)) {
    await QueueEntry.updateOne(
      { user: userObjectId, matchedGame: entry.matchedGame },
      { $set: { matchedGame: null, createdAt: new Date() } },
    );
  }
  return { status: "waiting" };
}

export async function joinMatchmakingQueue(user: MatchmakingUser): Promise<QueueResponse> {
  await connectToDatabase();
  const userObjectId = new Types.ObjectId(user.id);
  const initialStatus = await getMatchmakingStatus(user.id);
  if (initialStatus.status === "matched") return initialStatus;

  const existing = (await QueueEntry.findOne({
    user: userObjectId,
  }).lean()) as StoredQueueEntry | null;
  if (existing?.matchedGame) return { status: "waiting" };

  const now = new Date();
  await QueueEntry.findOneAndUpdate(
    { user: userObjectId },
    {
      $setOnInsert: {
        user: userObjectId,
        level: levelFromWins(user.stats?.wins ?? 0),
        matchedGame: null,
        createdAt: now,
      },
    },
    { upsert: true, new: true, setDefaultsOnInsert: true },
  );

  const token = new Types.ObjectId();
  const mine = (await QueueEntry.findOne({ user: userObjectId }).lean()) as StoredQueueEntry | null;
  if (!mine) return { status: "idle" };
  if (mine.matchedGame) return { status: "waiting" };

  const other = (await QueueEntry.findOneAndUpdate(
    {
      user: { $ne: userObjectId },
      matchedGame: null,
      $or: [
        { createdAt: { $lt: mine.createdAt } },
        { createdAt: mine.createdAt, _id: { $lt: mine._id } },
      ],
    },
    { $set: { matchedGame: token, createdAt: now } },
    { sort: { createdAt: 1, _id: 1 }, new: false },
  ).lean()) as StoredQueueEntry | null;

  if (!other) return { status: "waiting" };

  const lockedMe = (await QueueEntry.findOneAndUpdate(
    { user: userObjectId, matchedGame: null },
    { $set: { matchedGame: token, createdAt: now } },
    { new: false },
  ).lean()) as StoredQueueEntry | null;

  if (!lockedMe) {
    await releaseClaim(other.user, token, other.createdAt);
    return getMatchmakingStatus(user.id);
  }

  let gameId: string;
  try {
    const game = await startOnlineGame(other.user, user.id);
    gameId = game.id;
  } catch (error) {
    await Promise.all([
      releaseClaim(userObjectId, token, lockedMe.createdAt),
      releaseClaim(other.user, token, other.createdAt),
    ]);
    throw error;
  }

  const gameObjectId = new Types.ObjectId(gameId);
  const [mineUpdate, otherUpdate] = await Promise.all([
    QueueEntry.updateOne(
      { user: userObjectId, matchedGame: token },
      { $set: { matchedGame: gameObjectId } },
    ),
    QueueEntry.updateOne(
      { user: other.user, matchedGame: token },
      { $set: { matchedGame: gameObjectId } },
    ),
  ]);

  if (mineUpdate.matchedCount !== 1 || otherUpdate.matchedCount !== 1) {
    await Promise.all([
      QueueEntry.updateMany(
        { matchedGame: { $in: [token, gameObjectId] } },
        { $set: { matchedGame: null, createdAt: new Date() } },
      ),
      Game.deleteOne({ _id: gameObjectId }),
    ]);
    const stillQueued = await QueueEntry.exists({ user: userObjectId });
    return stillQueued ? { status: "waiting" } : { status: "idle" };
  }

  await QueueEntry.deleteOne({ user: userObjectId, matchedGame: gameObjectId });
  return { status: "matched", gameId };
}

export async function leaveMatchmakingQueue(userId: string): Promise<QueueResponse> {
  const current = await getMatchmakingStatus(userId);
  if (current.status === "matched") return current;
  await QueueEntry.deleteOne({ user: new Types.ObjectId(userId) });
  return { status: "idle" };
}
