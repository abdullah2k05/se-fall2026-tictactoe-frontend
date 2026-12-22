import { withApiHandler } from "@/lib/api/response";

type RouteHandler = (req: Request) => Promise<Response>;

function corsHeaders(req: Request): Record<string, string> {
  const headers: Record<string, string> = {
    "Access-Control-Allow-Methods": "GET,POST,OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Idempotency-Key, Accept",
    Vary: "Origin",
  };
  const allowed = (process.env.CORS_ORIGIN ?? "")
    .split(",")
    .map((origin) => origin.trim())
    .filter((origin) => origin.length > 0);

  if (allowed.includes("*")) {
    return { ...headers, "Access-Control-Allow-Origin": "*" };
  }

  const origin = req.headers.get("origin");
  if (!origin || !allowed.includes(origin)) return headers;
  return { ...headers, "Access-Control-Allow-Origin": origin };
}

export function withCors(response: Response, req: Request): Response {
  for (const [name, value] of Object.entries(corsHeaders(req))) {
    response.headers.set(name, value);
  }
  return response;
}

export function corsOptions(req: Request): Response {
  return withCors(new Response(null, { status: 204 }), req);
}

export function withCorsHandler(handler: RouteHandler): RouteHandler {
  const wrapped = withApiHandler(handler);
  return async (req) => withCors(await wrapped(req, undefined), req);
}
