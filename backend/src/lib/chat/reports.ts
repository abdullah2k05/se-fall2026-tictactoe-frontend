import { Types, isValidObjectId } from "mongoose";
import { z } from "zod";
import { ApiError } from "@/lib/api/errors";
import { connectToDatabase } from "@/lib/db/mongodb";
import { ChatMessage } from "@/models/ChatMessage";
import { ChatReport } from "@/models/ChatReport";
import { Game } from "@/models/Game";
import { User } from "@/models/User";

/**
 * Reporting abusive chat messages (REQ-CHAT-6) and the administrator's review of the reports
 * (REQ-ADMIN-3): dismiss the report, mute the sender's chat or ban the sender.
 */

export const reportBodySchema = z
  .object({ reason: z.string().trim().max(200).optional() })
  .nullable()
  .transform((body) => body ?? {});

export const REPORT_ACTIONS = ["dismiss", "mute", "ban"] as const;
export type ReportAction = (typeof REPORT_ACTIONS)[number];
export const resolveReportSchema = z.object({ action: z.enum(REPORT_ACTIONS) });

export const REPORT_STATUSES = ["open", "dismissed", "actioned"] as const;
export type ReportStatus = (typeof REPORT_STATUSES)[number];
export const reportsQuerySchema = z.object({
  status: z.enum(REPORT_STATUSES).default("open"),
});

export type ReportCheck =
  { ok: true } | { ok: false; reason: "NOT_A_PLAYER" | "OWN_MESSAGE" | "WRONG_GAME" };

/** Pure rules: only a player of the game may report, and only the other player's message. */
export function canReport(
  game: { playerX?: unknown; playerO?: unknown },
  message: { game: unknown; user: unknown },
  gameId: string,
  reporterId: string,
): ReportCheck {
  const players = [game.playerX, game.playerO].map((id) => (id ? String(id) : null));
  if (!players.includes(reporterId)) return { ok: false, reason: "NOT_A_PLAYER" };
  if (String(message.game) !== gameId) return { ok: false, reason: "WRONG_GAME" };
  if (String(message.user) === reporterId) return { ok: false, reason: "OWN_MESSAGE" };
  return { ok: true };
}

/** What a resolved report changes on the sender's account; null when nothing changes. */
export function senderUpdate(action: ReportAction): Record<string, unknown> | null {
  if (action === "mute") return { chatMuted: true };
  if (action === "ban") return { status: "banned" };
  return null;
}

/** POST /games/{id}/chat/{messageId}/report. Reporting the same message twice is harmless. */
export async function reportMessage(
  reporterId: string,
  gameId: string,
  messageId: string,
  reason?: string,
): Promise<{ reported: true }> {
  if (!isValidObjectId(gameId) || !isValidObjectId(messageId)) {
    throw new ApiError("NOT_FOUND", "Message not found.");
  }
  await connectToDatabase();
  const [game, message] = await Promise.all([
    Game.findById(gameId).select("playerX playerO").lean(),
    ChatMessage.findById(messageId).lean(),
  ]);
  if (!game || !message) throw new ApiError("NOT_FOUND", "Message not found.");

  const check = canReport(game, message, gameId, reporterId);
  if (!check.ok) {
    if (check.reason === "OWN_MESSAGE") {
      throw new ApiError("VALIDATION_ERROR", "You cannot report your own message.");
    }
    if (check.reason === "WRONG_GAME") throw new ApiError("NOT_FOUND", "Message not found.");
    throw new ApiError("FORBIDDEN", "Only players in this game can report messages.");
  }

  await ChatReport.updateOne(
    { message: message._id, reporter: new Types.ObjectId(reporterId) },
    {
      $setOnInsert: {
        game: message.game,
        sender: message.user,
        text: message.text,
        reason: reason || undefined,
        status: "open",
      },
    },
    { upsert: true },
  );
  return { reported: true };
}

export type AdminReport = {
  id: string;
  text: string;
  reason: string | null;
  status: ReportStatus;
  action: ReportAction | null;
  createdAt: string;
  gameId: string;
  gameCode: string | null;
  reporter: { id: string; username: string };
  sender: {
    id: string;
    username: string;
    status: string;
    chatMuted: boolean;
    /** Open reports against this sender, this one included. */
    openReports: number;
  };
};

type UserInfo = {
  _id: Types.ObjectId;
  username: string;
  status?: string | null;
  chatMuted?: boolean | null;
};

/** GET /admin/reports?status=open: newest first, at most 100. */
export async function listReports(status: ReportStatus = "open"): Promise<AdminReport[]> {
  await connectToDatabase();
  const reports = await ChatReport.find({ status }).sort({ createdAt: -1 }).limit(100).lean();
  if (reports.length === 0) return [];

  const userIds = [...new Set(reports.flatMap((r) => [String(r.reporter), String(r.sender)]))];
  const gameIds = [...new Set(reports.map((r) => String(r.game)))];
  const [users, games, openCounts] = await Promise.all([
    User.find({ _id: { $in: userIds } })
      .select("username status chatMuted")
      .lean<UserInfo[]>(),
    Game.find({ _id: { $in: gameIds } })
      .select("code")
      .lean<{ _id: Types.ObjectId; code?: string | null }[]>(),
    ChatReport.aggregate<{ _id: Types.ObjectId; count: number }>([
      { $match: { status: "open", sender: { $in: reports.map((r) => r.sender) } } },
      { $group: { _id: "$sender", count: { $sum: 1 } } },
    ]),
  ]);
  const userById = new Map(users.map((u) => [String(u._id), u]));
  const codeById = new Map(games.map((g) => [String(g._id), g.code ?? null]));
  const openBySender = new Map(openCounts.map((c) => [String(c._id), c.count]));

  return reports.map((report) => {
    const reporter = userById.get(String(report.reporter));
    const sender = userById.get(String(report.sender));
    return {
      id: String(report._id),
      text: report.text,
      reason: report.reason ?? null,
      status: report.status as ReportStatus,
      action: (report.action as ReportAction | null) ?? null,
      createdAt: new Date(report.createdAt).toISOString(),
      gameId: String(report.game),
      gameCode: codeById.get(String(report.game)) ?? null,
      reporter: { id: String(report.reporter), username: reporter?.username ?? "Deleted user" },
      sender: {
        id: String(report.sender),
        username: sender?.username ?? "Deleted user",
        status: sender?.status ?? "active",
        chatMuted: sender?.chatMuted ?? false,
        openReports: openBySender.get(String(report.sender)) ?? 0,
      },
    };
  });
}

/**
 * POST /admin/reports/{id}. Dismiss closes this report only; mute or ban act on the sender and close
 * every open report against them, since they have been dealt with.
 */
export async function resolveReport(
  id: string,
  action: ReportAction,
  adminId: string,
): Promise<{ resolved: number }> {
  if (!isValidObjectId(id)) throw new ApiError("NOT_FOUND", "Report not found.");
  await connectToDatabase();
  const report = await ChatReport.findById(id);
  if (!report) throw new ApiError("NOT_FOUND", "Report not found.");
  if (report.status !== "open") throw new ApiError("CONFLICT", "This report is already closed.");

  const update = senderUpdate(action);
  if (update && String(report.sender) === adminId) {
    throw new ApiError("FORBIDDEN", "You cannot act on your own account.");
  }

  const resolved = { resolvedBy: new Types.ObjectId(adminId), resolvedAt: new Date(), action };
  if (!update) {
    await ChatReport.updateOne(
      { _id: report._id, status: "open" },
      { $set: { ...resolved, status: "dismissed" } },
    );
    return { resolved: 1 };
  }

  await User.updateOne({ _id: report.sender }, { $set: update });
  const closed = await ChatReport.updateMany(
    { sender: report.sender, status: "open" },
    { $set: { ...resolved, status: "actioned" } },
  );
  return { resolved: closed.modifiedCount };
}
