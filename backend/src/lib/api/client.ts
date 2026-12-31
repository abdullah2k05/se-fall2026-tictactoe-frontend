import type { ApiResponse } from "./response";

/**
 * Frontend helper for calling our own API. Unwraps the standard envelope and
 * throws `ApiClientError` on failure, so pages can show `error.message`.
 */
export class ApiClientError extends Error {
  constructor(
    readonly code: string,
    message: string,
    readonly status: number,
    readonly details?: unknown,
  ) {
    super(message);
    this.name = "ApiClientError";
  }
}

export async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`/api/v1${path}`, {
      credentials: "same-origin",
      cache: "no-store", // session-dependent data must never come from the browser cache
      ...init,
      headers: { "Content-Type": "application/json", ...init?.headers },
    });
  } catch {
    throw new ApiClientError(
      "NETWORK_ERROR",
      "Could not reach the server. Check your connection.",
      0,
    );
  }

  let body: ApiResponse<T>;
  try {
    body = await res.json();
  } catch {
    throw new ApiClientError("INTERNAL_ERROR", "Unexpected response from server.", res.status);
  }

  if (!body.success) {
    const { code, message, details } = body.error;
    throw new ApiClientError(code, message, res.status, details);
  }
  return body.data;
}
