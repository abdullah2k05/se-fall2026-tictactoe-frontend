import { Schema, model, models, type InferSchemaType, type Model } from "mongoose";

/**
 * A player's report of an abusive chat message (REQ-CHAT-6). Administrators review open reports
 * and dismiss them or mute or ban the sender (REQ-ADMIN-3). The text is copied so the report still
 * makes sense if the message is ever removed.
 */
const chatReportSchema = new Schema(
  {
    message: { type: Schema.Types.ObjectId, ref: "ChatMessage", required: true },
    game: { type: Schema.Types.ObjectId, ref: "Game", required: true },
    reporter: { type: Schema.Types.ObjectId, ref: "User", required: true },
    sender: { type: Schema.Types.ObjectId, ref: "User", required: true },
    text: { type: String, required: true, maxlength: 200 },
    reason: { type: String, trim: true, maxlength: 200 },
    status: { type: String, enum: ["open", "dismissed", "actioned"], default: "open" },
    action: { type: String, enum: ["dismiss", "mute", "ban", null], default: null },
    resolvedBy: { type: Schema.Types.ObjectId, ref: "User" },
    resolvedAt: { type: Date },
  },
  { timestamps: true },
);

// One report per message and reporter; reporting again changes nothing.
chatReportSchema.index({ message: 1, reporter: 1 }, { unique: true });
chatReportSchema.index({ status: 1, createdAt: -1 });
chatReportSchema.index({ sender: 1, status: 1 });

export type ChatReportDoc = InferSchemaType<typeof chatReportSchema>;

export const ChatReport: Model<ChatReportDoc> =
  models.ChatReport ?? model<ChatReportDoc>("ChatReport", chatReportSchema);
