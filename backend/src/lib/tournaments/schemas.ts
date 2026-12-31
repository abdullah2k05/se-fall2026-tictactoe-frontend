import { z } from "zod";

/** POST /api/v1/organizer/tournaments: name, ISO start time and bracket capacity (REQ-TOUR-1). */
export const createTournamentSchema = z.object({
  name: z.string().trim().min(3, "Use at least 3 characters.").max(60),
  startsAt: z.iso.datetime("Use an ISO date and time."),
  maxPlayers: z.number().int().min(2).max(64),
});

/** Dynamic route ids are never trusted without a database lookup, but reject empty values early. */
export const tournamentIdSchema = z.string().min(1);

export type CreateTournamentInput = z.infer<typeof createTournamentSchema>;
