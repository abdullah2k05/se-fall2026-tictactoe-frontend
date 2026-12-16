import { z } from "zod";
import { DIFFICULTIES } from "@/lib/ai";

const markSchema = z.enum(["X", "O"]);

/** A 3 x 3 board as 9 cells (0..8, row by row), each "X", "O" or null. */
const boardSchema = z
  .array(markSchema.nullable())
  .length(9)
  .refine(
    (cells) => {
      const x = cells.filter((cell) => cell === "X").length;
      const o = cells.filter((cell) => cell === "O").length;
      return Math.abs(x - o) <= 1;
    },
    { message: "The board is not a position that can happen in a real game." },
  );

export const aiMoveRequestSchema = z.object({
  board: boardSchema,
  aiMark: markSchema,
  difficulty: z.enum(DIFFICULTIES),
  startMark: markSchema.optional(),
});

export const aiHintRequestSchema = z.object({
  board: boardSchema,
  mark: markSchema,
  startMark: markSchema.optional(),
});
