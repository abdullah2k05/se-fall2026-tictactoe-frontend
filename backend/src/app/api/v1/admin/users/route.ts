import { connection } from "next/server";
import { ok, withApiHandler } from "@/lib/api/response";
import { adminUsersQuerySchema } from "@/lib/auth/schemas";
import { requireAdmin } from "@/lib/auth/session";
import { listAdminUsers } from "@/lib/users/admin";

const handler = withApiHandler(async (req) => {
  await requireAdmin();

  const url = new URL(req.url);
  const { q, page } = adminUsersQuerySchema.parse({
    q: url.searchParams.get("q") ?? "",
    page: url.searchParams.get("page") ?? undefined,
  });

  return ok(await listAdminUsers(q, page));
});

export async function GET(req: Request) {
  await connection();
  return handler(req, undefined as never);
}
