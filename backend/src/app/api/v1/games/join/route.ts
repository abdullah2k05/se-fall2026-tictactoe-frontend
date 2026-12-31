import { ok, withApiHandler } from "@/lib/api/response";
import { requireUser } from "@/lib/auth/session";
import { joinGame } from "@/lib/games/service";
import { joinGameSchema } from "@/lib/games/types";

/** POST /api/v1/games/join: join a waiting game with an invite code (REQ-GAME-4). */
export const POST = withApiHandler(async (req) => {
  const user = await requireUser();
  const { code } = joinGameSchema.parse(await req.json().catch(() => null));
  return ok(await joinGame(user, code));
});
