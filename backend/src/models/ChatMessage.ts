import { Schema, model, models, type InferSchemaType, type Model } from "mongoose";

const chatMessageSchema = new Schema({
  game: { type: Schema.Types.ObjectId, ref: "Game", required: true },
  user: { type: Schema.Types.ObjectId, ref: "User", required: true },
  name: { type: String, required: true, trim: true, maxlength: 30 },
  text: { type: String, required: true, trim: true, minlength: 1, maxlength: 200 },
  createdAt: { type: Date, required: true, default: Date.now },
});

chatMessageSchema.index({ game: 1, createdAt: 1 });
chatMessageSchema.index({ user: 1, createdAt: -1 });

export type ChatMessageDoc = InferSchemaType<typeof chatMessageSchema>;

export const ChatMessage: Model<ChatMessageDoc> =
  models.ChatMessage ?? model<ChatMessageDoc>("ChatMessage", chatMessageSchema);
