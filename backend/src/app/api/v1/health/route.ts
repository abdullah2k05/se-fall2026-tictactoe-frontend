import { connection } from "next/server";
import { ok } from "@/lib/api/response";
import { connectToDatabase } from "@/lib/db/mongodb";
import { getAppEnv } from "@/lib/env";

/** GET /api/v1/health — used by Vercel checks, the frontend team and us to verify a deployment. */
export async function GET() {
  await connection(); // always run at request time, never prerender

  let database: "connected" | "not_configured" | "error" = "not_configured";
  if (process.env.MONGODB_URI) {
    try {
      const mongoose = await connectToDatabase();
      await mongoose.connection.db?.admin().ping();
      database = "connected";
    } catch (error) {
      console.error("[health] database ping failed:", error);
      database = "error";
    }
  }

  return ok({
    status: database === "error" ? "degraded" : "ok",
    environment: getAppEnv(),
    version: "v1",
    commit: process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7) ?? "local",
    database,
  });
}
