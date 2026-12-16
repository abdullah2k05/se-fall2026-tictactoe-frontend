import { connectToDatabase } from "@/lib/db/mongodb";
import { User } from "@/models/User";
import { GoogleAuthError, usernameBase, usernameCandidate, type GoogleProfile } from "./google";
import { isReservedEmail } from "./super-admin";
import type { Session } from "./session";

const MAX_USERNAME_TRIES = 8;

/**
 * Finds the player for a Google account, or creates one (REQ-ACC-1, REQ-ACC-2):
 * 1. the account already linked to this Google id,
 * 2. an account with the same verified email, which is then linked,
 * 3. otherwise a new account with a unique username made from the Google name.
 */
export async function findOrCreateGoogleUser(profile: GoogleProfile): Promise<Session> {
  // The super admin address must never be reachable through Google: anyone can own such a mailbox.
  if (isReservedEmail(profile.email)) throw new GoogleAuthError("RESERVED_EMAIL");
  await connectToDatabase();

  let user = await User.findOne({ googleId: profile.googleId });

  if (!user) {
    user = await User.findOne({ email: profile.email });
    if (user) {
      user.googleId = profile.googleId;
      // Google has checked this email, so a sign-up still waiting for its code is confirmed.
      if (user.emailVerified === false) user.emailVerified = true;
      if (!user.avatarUrl && profile.picture) user.avatarUrl = profile.picture;
      await user.save();
    }
  }

  if (!user) {
    const base = usernameBase(profile);
    for (let attempt = 0; attempt < MAX_USERNAME_TRIES && !user; attempt++) {
      const username = usernameCandidate(base, attempt);
      if (await User.exists({ username })) continue;
      try {
        user = await User.create({
          username,
          email: profile.email,
          googleId: profile.googleId,
          displayName: profile.name?.slice(0, 30),
          avatarUrl: profile.picture ?? undefined,
        });
      } catch (error) {
        // Someone took the username between the check and the insert: try the next one.
        if ((error as { code?: number }).code !== 11000) throw error;
      }
    }
    if (!user) throw new Error("Could not find a free username.");
  }

  if (user.status !== "active") throw new GoogleAuthError("ACCOUNT_BLOCKED");

  return {
    userId: user._id.toString(),
    username: user.username,
    isGuest: user.isGuest,
    role: user.role,
  };
}
