import { describe, expect, it } from "vitest";
import { z } from "zod";
import { ApiError } from "@/lib/api/errors";
import { fail, ok } from "@/lib/api/response";

describe("API response format", () => {
  it("wraps data in a success envelope", async () => {
    const res = ok({ hello: "world" }, 201);
    expect(res.status).toBe(201);
    expect(await res.json()).toEqual({ success: true, data: { hello: "world" } });
  });

  it("returns ApiError with its code and status", async () => {
    const res = fail(new ApiError("INVALID_MOVE", "Cell is occupied"));
    expect(res.status).toBe(422);
    expect(await res.json()).toEqual({
      success: false,
      error: { code: "INVALID_MOVE", message: "Cell is occupied" },
    });
  });

  it("maps Zod errors to VALIDATION_ERROR", async () => {
    const parsed = z.object({ cell: z.number() }).safeParse({ cell: "a" });
    const res = fail(parsed.error);
    const body = await res.json();
    expect(res.status).toBe(400);
    expect(body.error.code).toBe("VALIDATION_ERROR");
  });

  it("hides unknown errors behind INTERNAL_ERROR", async () => {
    const res = fail(new Error("db password leaked"));
    expect(res.status).toBe(500);
    expect((await res.json()).error.message).not.toContain("password");
  });
});
