import { z } from "zod";
import type { Types } from "mongoose";
import { ChatMessage } from "@/models/ChatMessage";
import { Game } from "@/models/Game";
import { User } from "@/models/User";
import { ApiError } from "@/lib/api/errors";
import { ok, withApiHandler } from "@/lib/api/response";
import { connectToDatabase } from "@/lib/db/mongodb";
import { filterOffensiveWords } from "@/lib/chat/filter";
import { checkChatRateLimit, CHAT_WINDOW_MS } from "@/lib/chat/rate-limit";
import type { ChatMessageView } from "@/lib/chat/types";
import { objectIdSchema } from "@/lib/validation/common";
import { requireSession } from "@/lib/auth/session";

const sendMessageSchema = z.object({ text: z.string().trim().min(1).max(200) });
const afterSchema = z.string().datetime({ offset: true });
type ChatRouteContext = RouteContext<"/api/v1/games/[id]/chat">;

type ChatContext = {
  gameId: string;
  userId: string;
  userObjectId: Types.ObjectId;
  playerName: string;
  chatMuted: boolean;
};

async function getChatContext(req: Request, id: string): Promise<ChatContext> {
  const session = requireSession(req);
  const gameId = objectIdSchema.parse(id);

  await connectToDatabase();
  const user = await User.findById(session.userId).select("username displayName status chatMuted");
  if (!user || user.status !== "active") throw new ApiError("UNAUTHORIZED");

  const game = await Game.findById(gameId).select("mode playerX playerO");
  if (!game) throw new ApiError("NOT_FOUND", "Game not found.");
  if (game.mode !== "online")
    throw new ApiError("FORBIDDEN", "Chat is only available in online games.");

  const userId = user._id.toString();
  const isPlayer = game.playerX?.toString() === userId || game.playerO?.toString() === userId;
  if (!isPlayer) throw new ApiError("FORBIDDEN", "Only players in this game can use chat.");

  return {
    gameId,
    userId,
    userObjectId: user._id,
    playerName: user.displayName?.trim() || user.username,
    chatMuted: user.chatMuted ?? false,
  };
}

function toChatMessageView(
  message: {
    _id: { toString(): string };
    user: { toString(): string };
    name: string;
    text: string;
    createdAt: Date;
  },
  userId: string,
): ChatMessageView {
  return {
    id: message._id.toString(),
    name: message.name,
    text: message.text,
    createdAt: message.createdAt.toISOString(),
    isMine: message.user.toString() === userId,
  };
}

export const GET = withApiHandler(async (req: Request, ctx: ChatRouteContext) => {
  const { id } = await ctx.params;
  const chat = await getChatContext(req, id);
  const rawAfter = new URL(req.url).searchParams.get("after");
  const after = rawAfter === null ? undefined : new Date(afterSchema.parse(rawAfter));
  const query = after ? { game: chat.gameId, createdAt: { $gt: after } } : { game: chat.gameId };
  const messages = await ChatMessage.find(query).sort({ createdAt: 1 }).lean();

  return ok(messages.map((message) => toChatMessageView(message, chat.userId)));
});

export const POST = withApiHandler(async (req: Request, ctx: ChatRouteContext) => {
  const { id } = await ctx.params;
  const chat = await getChatContext(req, id);
  if (chat.chatMuted) {
    throw new ApiError("FORBIDDEN", "An administrator has turned off chat for your account.");
  }
  const body = sendMessageSchema.parse(await req.json().catch(() => null));
  const now = new Date();
  const recentMessages = await ChatMessage.find({
    user: chat.userObjectId,
    createdAt: { $gte: new Date(now.getTime() - CHAT_WINDOW_MS) },
  })
    .select("createdAt")
    .sort({ createdAt: -1 })
    .limit(10)
    .lean();
  const limit = checkChatRateLimit(
    recentMessages.map((message) => message.createdAt),
    now.getTime(),
  );
  if (!limit.allowed) {
    throw new ApiError("RATE_LIMITED", limit.message, { retryAfterMs: limit.retryAfterMs });
  }

  const message = await ChatMessage.create({
    game: chat.gameId,
    user: chat.userObjectId,
    name: chat.playerName,
    text: filterOffensiveWords(body.text),
    createdAt: now,
  });

  return ok(toChatMessageView(message, chat.userId), 201);
});
