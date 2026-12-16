import { connection } from "next/server";
import { ApiError } from "@/lib/api/errors";
import { ok, withApiHandler } from "@/lib/api/response";
import { processDueTournaments } from "@/lib/tournaments/service";

const handler = withApiHandler(async (req: Request) => {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) {
    throw new ApiError("UNAUTHORIZED");
  }
  return ok({ processed: await processDueTournaments() });
});

/** GET /api/v1/cron/tournaments: starts or cancels tournaments whose start time has passed. */
export async function GET(req: Request) {
  await connection();
  return handler(req, undefined as never);
}
