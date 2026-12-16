import { Schema, model, models, type InferSchemaType, type Model } from "mongoose";

/** Small site-wide values, one document per key (e.g. when the leaderboard was last reset). */
const appSettingSchema = new Schema(
  {
    key: { type: String, required: true, unique: true },
    date: { type: Date },
  },
  { timestamps: true },
);

export type AppSettingDoc = InferSchemaType<typeof appSettingSchema>;

export const AppSetting: Model<AppSettingDoc> =
  models.AppSetting ?? model<AppSettingDoc>("AppSetting", appSettingSchema);
