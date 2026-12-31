import { ApiError } from "@/lib/api/errors";
import { hashPassword } from "@/lib/auth/password";
import type { RegisterInput } from "@/lib/auth/schemas";
import { isReservedEmail } from "@/lib/auth/super-admin";
import { connectToDatabase } from "@/lib/db/mongodb";
import { User } from "@/models/User";

const USERNAME_TAKEN = "That username is already taken.";
const EMAIL_TAKEN = "An account with that email already exists.";
const CONFLICT_MESSAGE = "That username or email is already in use.";

/** Pure shape of a new player, so it can be tested without a database. */
export function buildRegisteredUser(input: RegisterInput, passwordHash: string) {
  return {
    username: input.username,
    email: input.email.trim().toLowerCase(),
    passwordHash,
    displayName: input.username,
    role: "player" as const,
    isGuest: false,
    // Confirmed when the sign-up code from the email is entered (NFR-2).
    emailVerified: false,
    status: "active" as const,
    stats: { wins: 0, losses: 0, draws: 0 },
  };
}

function isDuplicateKeyError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error as { code?: unknown }).code === 11000
  );
}

/** Registers a player with a hashed password, rejecting taken usernames/emails. */
export async function createRegisteredUser(input: RegisterInput) {
  if (isReservedEmail(input.email)) throw new ApiError("CONFLICT", CONFLICT_MESSAGE);
  await connectToDatabase();
  const data = buildRegisteredUser(input, hashPassword(input.password));

  const taken = await User.findOne({
    $or: [{ username: data.username }, { email: data.email }],
  }).select("username email");
  if (taken) {
    throw new ApiError("CONFLICT", taken.email === data.email ? EMAIL_TAKEN : USERNAME_TAKEN);
  }

  try {
    return await User.create(data);
  } catch (error) {
    if (isDuplicateKeyError(error)) throw new ApiError("CONFLICT", CONFLICT_MESSAGE);
    throw error;
  }
}
