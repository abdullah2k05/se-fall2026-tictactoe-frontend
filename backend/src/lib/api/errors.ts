/**
 * Single error format for the whole API (REQ-DEV-4).
 * Every failed request returns: { success: false, error: { code, message, details? } }
 */
export const ErrorCode = {
  VALIDATION_ERROR: { status: 400, message: "The request is invalid." },
  UNAUTHORIZED: { status: 401, message: "You must be logged in." },
  FORBIDDEN: { status: 403, message: "You are not allowed to do this." },
  NOT_FOUND: { status: 404, message: "The requested resource was not found." },
  CONFLICT: { status: 409, message: "The request conflicts with the current state." },
  INVALID_MOVE: { status: 422, message: "That move is not allowed." },
  RATE_LIMITED: { status: 429, message: "Too many requests. Slow down." },
  NOT_IMPLEMENTED: { status: 501, message: "This endpoint is not implemented yet." },
  SERVICE_UNAVAILABLE: { status: 503, message: "A required service is unavailable." },
  INTERNAL_ERROR: { status: 500, message: "Something went wrong on our side." },
} as const;

export type ErrorCodeKey = keyof typeof ErrorCode;

export class ApiError extends Error {
  readonly code: ErrorCodeKey;
  readonly status: number;
  readonly details?: unknown;

  constructor(code: ErrorCodeKey, message?: string, details?: unknown) {
    super(message ?? ErrorCode[code].message);
    this.name = "ApiError";
    this.code = code;
    this.status = ErrorCode[code].status;
    this.details = details;
  }
}
