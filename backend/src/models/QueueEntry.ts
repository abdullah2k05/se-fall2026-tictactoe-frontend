import { Schema, model, models, type InferSchemaType, type Model } from "mongoose";

const queueEntrySchema = new Schema({
  user: { type: Schema.Types.ObjectId, ref: "User", required: true, unique: true },
  level: { type: Number, required: true, min: 1 },
  matchedGame: { type: Schema.Types.ObjectId, ref: "Game", default: null },
  createdAt: { type: Date, required: true, default: Date.now },
});

queueEntrySchema.index({ matchedGame: 1, createdAt: 1 });

export type QueueEntryDoc = InferSchemaType<typeof queueEntrySchema>;

export const QueueEntry: Model<QueueEntryDoc> =
  models.QueueEntry ?? model<QueueEntryDoc>("QueueEntry", queueEntrySchema);
