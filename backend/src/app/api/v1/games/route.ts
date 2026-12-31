import { ok, withApiHandler } from "@/lib/api/response";
import { requireUser } from "@/lib/auth/session";
import { createGame } from "@/lib/games/service";
import { createGameSchema } from "@/lib/games/types";

/** POST /api/v1/games: create an online invite game or an AI game (REQ-GAME-1, 2, 3). */
export const POST = withApiHandler(async (req) => {
  const user = await requireUser();
  const input = createGameSchema.parse(await req.json().catch(() => null));
  return ok(await createGame(user, input), 201);
});
