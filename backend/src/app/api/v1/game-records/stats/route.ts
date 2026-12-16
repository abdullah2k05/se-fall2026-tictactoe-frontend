import { connection } from "next/server";
import { corsOptions, withCorsHandler } from "@/lib/api/cors";
import { ok } from "@/lib/api/response";
import { listGameRecords } from "@/lib/records/service";
import { computeRecordStats } from "@/lib/records/stats";

export const OPTIONS = corsOptions;

export const GET = withCorsHandler(async () => {
  await connection();
  return ok(computeRecordStats(await listGameRecords()));
});
