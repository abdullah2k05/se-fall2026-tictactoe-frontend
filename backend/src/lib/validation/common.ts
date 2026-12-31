import { z } from "zod";
import { isValidObjectId } from "mongoose";

/** Shared request validation schemas. Feature-specific schemas go next to their feature. */
export const objectIdSchema = z.string().refine(isValidObjectId, "Invalid id");

export const paginationSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});
