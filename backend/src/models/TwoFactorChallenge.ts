import { Schema, model, models, type InferSchemaType, type Model } from "mongoose";

/**
 * One pending two-factor login (NFR-2). Only a SHA-256 hash of the 6-digit code is stored.
 * MongoDB deletes the document shortly after `expiresAt` (TTL index).
 */
const twoFactorChallengeSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: "User", required: true },
    codeHash: { type: String, required: true },
    expiresAt: { type: Date, required: true },
    attempts: { type: Number, default: 0 },
  },
  { timestamps: true },
);

twoFactorChallengeSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export type TwoFactorChallengeDoc = InferSchemaType<typeof twoFactorChallengeSchema>;

export const TwoFactorChallenge: Model<TwoFactorChallengeDoc> =
  models.TwoFactorChallenge ??
  model<TwoFactorChallengeDoc>("TwoFactorChallenge", twoFactorChallengeSchema);
