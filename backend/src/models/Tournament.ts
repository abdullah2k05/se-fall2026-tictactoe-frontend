import { Schema, model, models, type InferSchemaType, type Model } from "mongoose";

/**
 * Knockout tournament (REQ-TOUR-*). The bracket logic lives in src/lib/tournaments/bracket.ts;
 * `matches` holds its output, one entry per match of every round.
 */
const matchSchema = new Schema(
  {
    round: { type: Number, required: true, min: 1 },
    index: { type: Number, required: true, min: 0 },
    a: { type: Schema.Types.ObjectId, ref: "User", default: null },
    b: { type: Schema.Types.ObjectId, ref: "User", default: null },
    winner: { type: Schema.Types.ObjectId, ref: "User", default: null },
    gameId: { type: Schema.Types.ObjectId, ref: "Game", default: null },
    bye: { type: Boolean, default: false },
  },
  { _id: false },
);

/** A player's request to join. Accepted requests move into `players` and are removed from here. */
const requestSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: "User", required: true },
    status: { type: String, enum: ["pending", "declined"], default: "pending" },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: false },
);

const tournamentSchema = new Schema(
  {
    name: { type: String, required: true, trim: true, minlength: 3, maxlength: 60 },
    status: {
      type: String,
      enum: ["open", "running", "finished", "cancelled"],
      default: "open",
    },
    maxPlayers: { type: Number, required: true, min: 2, max: 64 },
    players: { type: [{ type: Schema.Types.ObjectId, ref: "User" }], default: [] },
    requests: { type: [requestSchema], default: [] },
    matches: { type: [matchSchema], default: [] },
    champion: { type: Schema.Types.ObjectId, ref: "User", default: null },
    startsAt: { type: Date },
    createdBy: { type: Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true },
);

tournamentSchema.index({ status: 1, createdAt: -1 });

export type TournamentDoc = InferSchemaType<typeof tournamentSchema>;

// Reuse the compiled model across hot reloads / warm serverless invocations.
export const Tournament: Model<TournamentDoc> =
  models.Tournament ?? model<TournamentDoc>("Tournament", tournamentSchema);
