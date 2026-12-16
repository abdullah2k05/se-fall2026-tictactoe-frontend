import { Schema, model, models, type InferSchemaType, type Model } from "mongoose";

/**
 * A single Tic Tac Toe match (REQ-GAME-*, REQ-STATS-1/2).
 * Same-screen ("local") games run entirely in the browser and are never stored here (SCRUM-134).
 */
const moveSchema = new Schema(
  {
    cell: { type: Number, required: true, min: 0, max: 8 },
    mark: { type: String, enum: ["X", "O"], required: true },
    at: { type: Date, default: Date.now },
  },
  { _id: false },
);

const gameSchema = new Schema(
  {
    mode: { type: String, enum: ["online", "ai"], required: true },
    code: { type: String, unique: true, sparse: true, uppercase: true }, // invite code (REQ-GAME-3)
    playerX: { type: Schema.Types.ObjectId, ref: "User" },
    playerO: { type: Schema.Types.ObjectId, ref: "User" },
    aiDifficulty: { type: String, enum: ["easy", "medium", "hard"] },
    board: { type: [String], default: () => Array(9).fill(null) },
    moves: { type: [moveSchema], default: [] },
    turn: { type: String, enum: ["X", "O"], default: "X" },
    startMark: { type: String, enum: ["X", "O"], default: "X" },
    status: {
      type: String,
      enum: ["waiting", "in_progress", "finished", "aborted"],
      default: "waiting",
    },
    result: { type: String, enum: ["X", "O", "draw", null], default: null },
    winningLine: { type: [Number], default: undefined },
    tournament: { type: Schema.Types.ObjectId, ref: "Tournament" },
    /** Number of moves played; clients send it back so stale moves are rejected (REQ-GAME-7). */
    version: { type: Number, default: 0 },
    finishedReason: {
      type: String,
      enum: ["line", "draw", "resign", "timeout", "disconnect", "walkover", null],
      default: null,
    },
    /** Farham's stats recorder uses this to avoid recording a game twice. */
    statsRecorded: { type: Boolean, default: false },
    turnDeadline: { type: Date },
    /**
     * Tournament games only: until this time a player who has not opened the game yet is waited
     * for. After it, a player who never showed up loses by walkover (REQ-TOUR-7).
     */
    showUpBy: { type: Date },
    lastSeen: { X: { type: Date }, O: { type: Date } },
    finishedAt: { type: Date },
  },
  { timestamps: true },
);

// `code` already has a unique index from the field definition above; queries for open games
// need this compound index (SCRUM-134).
gameSchema.index({ status: 1, updatedAt: -1 });

export type GameDoc = InferSchemaType<typeof gameSchema>;

export const Game: Model<GameDoc> = models.Game ?? model<GameDoc>("Game", gameSchema);
