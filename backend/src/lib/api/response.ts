import { ZodError } from "zod";
import { ApiError } from "./errors";

export type ApiSuccess<T> = { success: true; data: T };
export type ApiFailure = {
  success: false;
  error: { code: string; message: string; details?: unknown };
};
export type ApiResponse<T> = ApiSuccess<T> | ApiFailure;

export function ok<T>(data: T, status = 200) {
  return Response.json({ success: true, data } satisfies ApiSuccess<T>, { status });
}

export function fail(error: unknown) {
  const apiError = toApiError(error);
  const body: ApiFailure = {
    success: false,
    error: { code: apiError.code, message: apiError.message },
  };
  if (apiError.details !== undefined) body.error.details = apiError.details;
  return Response.json(body, { status: apiError.status });
}

const FIELD_LABELS: Record<string, string> = {
  username: "Username",
  email: "Email",
  password: "Password",
  identifier: "Username or email",
};

/** Turns Zod issues into one readable sentence, e.g. "Username: Use 3-20 letters, numbers or underscores." */
function validationMessage(error: ZodError): string {
  const messages = error.issues.map((issue) => {
    const field = String(issue.path[0] ?? "");
    if (!field) return "The request body must be valid JSON.";
    const label = FIELD_LABELS[field] ?? field;
    if (issue.code === "invalid_type") return `${label} is required.`;
    return `${label}: ${issue.message}`;
  });
  return [...new Set(messages)].join(" ");
}

function toApiError(error: unknown): ApiError {
  if (error instanceof ApiError) return error;
  if (error instanceof ZodError) {
    return new ApiError("VALIDATION_ERROR", validationMessage(error), error.issues);
  }
  console.error("[api] unhandled error:", error);
  return new ApiError("INTERNAL_ERROR");
}

type Handler<C> = (req: Request, ctx: C) => Promise<Response>;

/** Wraps a route handler so any thrown error is returned in the standard format. */
export function withApiHandler<C>(handler: Handler<C>): Handler<C> {
  return async (req, ctx) => {
    try {
      return await handler(req, ctx);
    } catch (error) {
      return fail(error);
    }
  };
}
