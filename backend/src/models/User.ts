import { Schema, model, models, type InferSchemaType, type Model } from "mongoose";

/**
 * Player account (REQ-ACC-*, REQ-GUEST-*, REQ-LEVEL-*).
 * Initial draft — the Data Layer lead owns changes to this schema.
 */
const userSchema = new Schema(
  {
    username: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      minlength: 3,
      maxlength: 20,
    },
    email: { type: String, unique: true, sparse: true, lowercase: true, trim: true },
    passwordHash: { type: String, select: false },
    googleId: { type: String, unique: true, sparse: true }, // Google account id ("sub"), REQ-ACC-1
    displayName: { type: String, trim: true, maxlength: 30 },
    avatarUrl: { type: String },
    role: { type: String, enum: ["player", "organizer", "admin"], default: "player" },
    isGuest: { type: Boolean, default: false },
    status: { type: String, enum: ["active", "suspended", "banned"], default: "active" },
    /**
     * False for a password sign-up until it enters the code emailed to it (NFR-2). No default:
     * accounts made before sign-up codes, and Google or guest accounts, have no value and count
     * as checked.
     */
    emailVerified: { type: Boolean },
    /** Ask for an emailed 6-digit code after the password (NFR-2, SCRUM-168). */
    twoFactorEnabled: { type: Boolean, default: false },
    failedLogins: { type: Number, default: 0 },
    lockedUntil: { type: Date, default: null },
    stats: {
      wins: { type: Number, default: 0 },
      losses: { type: Number, default: 0 },
      draws: { type: Number, default: 0 },
    },
    /**
     * Results since the last leaderboard reset (REQ-ADMIN-6). Counted next to `stats`, which keeps
     * the lifetime totals so a reset never lowers a level (REQ-LEVEL-6).
     */
    season: {
      wins: { type: Number, default: 0 },
      losses: { type: Number, default: 0 },
      draws: { type: Number, default: 0 },
    },
    /** Set by an administrator after reported abuse: the player can no longer chat (REQ-ADMIN-3). */
    chatMuted: { type: Boolean, default: false },
  },
  { timestamps: true },
);

// Leaderboard sorts by wins (REQ-STATS-4); without an index it scans every user.
userSchema.index({ "stats.wins": -1 });

export type UserDoc = InferSchemaType<typeof userSchema>;

// Reuse the compiled model across hot reloads / warm serverless invocations.
export const User: Model<UserDoc> = models.User ?? model<UserDoc>("User", userSchema);
