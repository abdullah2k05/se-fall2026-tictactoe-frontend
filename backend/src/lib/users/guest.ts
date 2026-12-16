import { randomInt } from "node:crypto";
import type { HydratedDocument } from "mongoose";
import { ApiError } from "@/lib/api/errors";
import { connectToDatabase } from "@/lib/db/mongodb";
import { User, type UserDoc } from "@/models/User";

const MAX_ATTEMPTS = 8;

/** A guest username is `Guest-` plus four random digits (REQ-GUEST-1). */
export function makeGuestUsername(random: () => number = () => randomInt(0, 10_000)): string {
  return `Guest-${String(random()).padStart(4, "0")}`;
}

function isDuplicateKeyError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error as { code?: unknown }).code === 11000
  );
}

/** Creates a guest account with no email or password, retrying taken usernames. */
export async function createGuestUser(): Promise<HydratedDocument<UserDoc>> {
  await connectToDatabase();

  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt += 1) {
    const username = makeGuestUsername();
    if (await User.exists({ username })) continue;

    try {
      return await User.create({
        username,
        displayName: username,
        isGuest: true,
        role: "player",
        status: "active",
        stats: { wins: 0, losses: 0, draws: 0 },
      });
    } catch (error) {
      if (isDuplicateKeyError(error) && attempt < MAX_ATTEMPTS - 1) continue;
      if (isDuplicateKeyError(error)) break;
      throw error;
    }
  }

  throw new ApiError("CONFLICT", "Could not create a guest account. Please try again.");
}
