import { connection } from "next/server";
import { ok, withApiHandler } from "@/lib/api/response";
import { requireOrganizer } from "@/lib/auth/session";
import { createTournamentSchema } from "@/lib/tournaments/schemas";
import { createTournament, listManagedTournaments } from "@/lib/tournaments/service";

const list = withApiHandler(async () => {
  const user = await requireOrganizer();
  return ok(await listManagedTournaments({ id: user._id.toString(), role: user.role }));
});

/** GET /api/v1/organizer/tournaments: the tournaments this organizer created, with join requests. */
export async function GET(req: Request) {
  await connection();
  return list(req, undefined as never);
}

/** POST /api/v1/organizer/tournaments: create a knockout tournament owned by the caller (REQ-TOUR-1). */
export const POST = withApiHandler(async (req) => {
  const user = await requireOrganizer();
  const input = createTournamentSchema.parse(await req.json().catch(() => null));
  return ok(await createTournament(user, input), 201);
});
