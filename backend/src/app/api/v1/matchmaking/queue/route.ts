import { ok, withApiHandler } from "@/lib/api/response";
import { requireUser } from "@/lib/auth/session";
import {
  getMatchmakingStatus,
  joinMatchmakingQueue,
  leaveMatchmakingQueue,
} from "@/lib/matchmaking/queue";

export const POST = withApiHandler(async () => {
  const user = await requireUser();
  return ok(await joinMatchmakingQueue(user));
});

export const GET = withApiHandler(async () => {
  const user = await requireUser();
  return ok(await getMatchmakingStatus(user.id));
});

export const DELETE = withApiHandler(async () => {
  const user = await requireUser();
  return ok(await leaveMatchmakingQueue(user.id));
});
