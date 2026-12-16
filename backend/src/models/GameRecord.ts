import { Schema, model, models, type InferSchemaType, type Model } from "mongoose";

const moveSchema = new Schema(
  {
    index: { type: Number, required: true },
    row: { type: Number, required: true },
    col: { type: Number, required: true },
    symbol: { type: String, enum: ["X", "O"], required: true },
  },
  { _id: false },
);

const gameRecordSchema = new Schema(
  {
    id: { type: String, required: true, unique: true },
    idempotencyKey: { type: String, required: true, unique: true },
    boardSize: { type: Number, enum: [3, 4], required: true },
    mode: { type: String, enum: ["friend", "ai"], required: true },
    result: { type: String, enum: ["win", "draw"], required: true },
    winner: { type: String, enum: ["X", "O", null], default: null },
    humanSymbol: { type: String, enum: ["X", "O"], required: true },
    aiSymbol: { type: String, enum: ["X", "O", null], default: null },
    completedAt: { type: Date, required: true },
    moves: { type: [moveSchema], default: [] },
  },
  { timestamps: true },
);

gameRecordSchema.index({ completedAt: -1, createdAt: -1 });

export type GameRecordDoc = InferSchemaType<typeof gameRecordSchema>;

export const GameRecordModel: Model<GameRecordDoc> =
  models.GameRecord ?? model<GameRecordDoc>("GameRecord", gameRecordSchema);
