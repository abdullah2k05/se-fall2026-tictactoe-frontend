import { z } from "zod";

const envSchema = z.object({
  MONGODB_URI: z.string().min(1, "MONGODB_URI is required"),
  MONGODB_DB: z.string().min(1).default("tictactoe"),
  APP_ENV: z.enum(["development", "staging", "production"]).default("development"),
});

export type Env = z.infer<typeof envSchema>;

let cached: Env | undefined;

/**
 * Validated environment variables. Read lazily (not at import time) so that
 * `next build` and CI can run without database credentials.
 */
export function getEnv(): Env {
  cached ??= envSchema.parse(process.env);
  return cached;
}

/** Deployment environment, safe to call without a database configured. */
export function getAppEnv(): Env["APP_ENV"] {
  const parsed = envSchema.shape.APP_ENV.safeParse(process.env.APP_ENV);
  return parsed.success ? parsed.data : "development";
}
