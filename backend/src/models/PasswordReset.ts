import { Schema, model, models, type InferSchemaType, type Model } from "mongoose";

/**
 * One password reset link (REQ-ACC-5). Only a SHA-256 hash of the token is stored, the link works
 * once (`usedAt`), and MongoDB deletes the document after `expiresAt` (TTL index).
 */
const passwordResetSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    tokenHash: { type: String, required: true, unique: true },
    expiresAt: { type: Date, required: true },
    usedAt: { type: Date, default: null },
  },
  { timestamps: true },
);

passwordResetSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export type PasswordResetDoc = InferSchemaType<typeof passwordResetSchema>;

export const PasswordReset: Model<PasswordResetDoc> =
  models.PasswordReset ?? model<PasswordResetDoc>("PasswordReset", passwordResetSchema);
