import { describe, expect, it } from "vitest";
import { POST as postHint } from "@/app/api/v1/ai/hint/route";
import { POST as postMove } from "@/app/api/v1/ai/move/route";

const call = (handler: (req: Request, ctx: never) => Promise<Response>, body: unknown) =>
  handler(
    new Request("http://localhost/api/v1/ai/x", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: typeof body === "string" ? body : JSON.stringify(body),
    }),
    undefined as never,
  );

const empty = Array(9).fill(null);

describe("POST /api/v1/ai/move", () => {
  it("returns the computer's move, the new board and the game status (REQ-AI-1, REQ-AI-2)", async () => {
    const res = await call(postMove, { board: empty, aiMark: "X", difficulty: "hard" });
    const json = await res.json();
    expect(res.status).toBe(200);
    expect(json.success).toBe(true);
    expect(json.data.board[json.data.cell]).toBe("X");
    expect(json.data.status).toBe("in_progress");
  });

  it("reports a win and the winning line", async () => {
    const board = ["X", "X", null, "O", "O", null, null, null, null];
    const json = await (await call(postMove, { board, aiMark: "X", difficulty: "medium" })).json();
    expect(json.data.cell).toBe(2);
    expect(json.data).toMatchObject({ status: "won", winner: "X", winningLine: [0, 1, 2] });
  });

  it("lets the computer play second as O (REQ-AI-6)", async () => {
    const board = ["X", ...Array(8).fill(null)];
    const res = await call(postMove, { board, aiMark: "O", difficulty: "hard" });
    expect(res.status).toBe(200);
  });

  it("lets the computer open as O when O is the chosen starter", async () => {
    const res = await call(postMove, {
      board: empty,
      aiMark: "O",
      difficulty: "hard",
      startMark: "O",
    });
    const json = await res.json();
    expect(res.status).toBe(200);
    expect(json.data.board[json.data.cell]).toBe("O");
  });

  it("rejects an unknown difficulty with VALIDATION_ERROR", async () => {
    const res = await call(postMove, { board: empty, aiMark: "X", difficulty: "insane" });
    expect(res.status).toBe(400);
    expect((await res.json()).error.code).toBe("VALIDATION_ERROR");
  });

  it("rejects a board that cannot happen and a body that is not JSON", async () => {
    const tooManyO = ["O", "O", "O", ...Array(6).fill(null)];
    expect(
      (await call(postMove, { board: tooManyO, aiMark: "X", difficulty: "easy" })).status,
    ).toBe(400);
    expect((await call(postMove, "not json")).status).toBe(400);
  });

  it("rejects a finished game and the wrong turn with INVALID_MOVE", async () => {
    const finished = ["X", "X", "X", "O", "O", null, null, null, null];
    const res = await call(postMove, { board: finished, aiMark: "O", difficulty: "hard" });
    expect(res.status).toBe(422);
    expect((await res.json()).error.code).toBe("INVALID_MOVE");

    const wrongTurn = await call(postMove, { board: empty, aiMark: "O", difficulty: "hard" });
    expect(wrongTurn.status).toBe(422);
  });
});

describe("POST /api/v1/ai/hint", () => {
  it("suggests the winning move (REQ-AI-7)", async () => {
    const board = ["X", "X", null, "O", "O", null, null, null, null];
    const json = await (await call(postHint, { board, mark: "X" })).json();
    expect(json).toEqual({ success: true, data: { cell: 2 } });
  });

  it("accepts an O-first hint when O is the chosen starter", async () => {
    const json = await (await call(postHint, { board: empty, mark: "O", startMark: "O" })).json();
    expect(json).toEqual({ success: true, data: { cell: 4 } });
  });

  it("rejects a hint for the player who is not to move", async () => {
    const res = await call(postHint, { board: empty, mark: "O" });
    expect(res.status).toBe(422);
  });
});
