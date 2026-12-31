import { ApiError } from "@/lib/api/errors";
import { fail } from "@/lib/api/response";

/** Any unknown /api/v1/* route returns a JSON 404 in the standard error format. */
function notFound(req: Request) {
  const { pathname } = new URL(req.url);
  return fail(new ApiError("NOT_FOUND", `No API route matches ${req.method} ${pathname}`));
}

export {
  notFound as GET,
  notFound as POST,
  notFound as PUT,
  notFound as PATCH,
  notFound as DELETE,
};
