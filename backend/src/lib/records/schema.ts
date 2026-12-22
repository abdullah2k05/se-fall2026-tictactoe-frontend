import { z } from "zod";

const symbolSchema = z.enum(["X", "O"]);

const completedAtSchema = z.string().refine(
  (value) =>
    /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/.test(value) &&
    !Number.isNaN(Date.parse(value)),
  { message: "completedAt must be a valid ISO date." },
);

export const moveSchema = z.object({
  index: z.number().int().min(0),
  row: z.number().int().min(0),
  col: z.number().int().min(0),
  symbol: symbolSchema,
});

export const gameRecordSchema = z
  .object({
    id: z.string().min(1),
    idempotencyKey: z.string().min(1),
    boardSize: z.union([z.literal(3), z.literal(4)]),
    mode: z.enum(["friend", "ai"]),
    result: z.enum(["win", "draw"]),
    winner: z.union([symbolSchema, z.null()]),
    humanSymbol: symbolSchema,
    aiSymbol: z.union([symbolSchema, z.null()]).optional(),
    completedAt: completedAtSchema,
    moves: z.array(moveSchema).min(1).max(16),
  })
  .superRefine((record, ctx) => {
    if (record.result === "draw" && record.winner !== null) {
      ctx.addIssue({ code: "custom", path: ["winner"], message: "A draw must have no winner." });
    }
    if (record.result === "win" && record.winner === null) {
      ctx.addIssue({ code: "custom", path: ["winner"], message: "A win must have a winner." });
    }
    if (
      record.mode === "ai" &&
      record.winner !== null &&
      record.winner !== record.humanSymbol &&
      record.winner !== record.aiSymbol
    ) {
      ctx.addIssue({ code: "custom", path: ["winner"], message: "The winner must be a player symbol." });
    }

    const cells = record.boardSize * record.boardSize;
    const seen = new Set<number>();
    record.moves.forEach((move, position) => {
      if (move.index >= cells || move.row >= record.boardSize || move.col >= record.boardSize) {
        ctx.addIssue({ code: "custom", path: ["moves", position], message: "Move is outside the board." });
      }
      if (move.index !== move.row * record.boardSize + move.col) {
        ctx.addIssue({ code: "custom", path: ["moves", position], message: "Move coordinates do not match." });
      }
      if (seen.has(move.index)) {
        ctx.addIssue({ code: "custom", path: ["moves", position], message: "A cell cannot be played twice." });
      }
      seen.add(move.index);
    });
  });

export const idempotencyKeyHeaderSchema = z.string().min(1);

export type GameRecordJson = z.infer<typeof gameRecordSchema>;
