import { connection } from "next/server";
import { corsOptions, withCorsHandler } from "@/lib/api/cors";
import { ApiError } from "@/lib/api/errors";
import { ok } from "@/lib/api/response";
import { gameRecordSchema } from "@/lib/records/schema";
import { createGameRecord, listGameRecords } from "@/lib/records/service";

export const OPTIONS = corsOptions;

export const GET = withCorsHandler(async () => {
  await connection();
  return ok({ records: await listGameRecords() });
});

export const POST = withCorsHandler(async (req) => {
  await connection();
  const idempotencyKey = req.headers.get("idempotency-key");
  if (!idempotencyKey) {
    throw new ApiError("VALIDATION_ERROR", "Idempotency-Key header is required.");
  }
  const body = gameRecordSchema.parse(await req.json().catch(() => null));
  if (body.idempotencyKey !== idempotencyKey) {
    throw new ApiError("VALIDATION_ERROR", "Idempotency-Key must match the record.");
  }
  const { record, created } = await createGameRecord(body, idempotencyKey);
  return ok(record, created ? 201 : 200);
});
