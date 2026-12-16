import { levelProgress } from "@/lib/game/level";

export type UserRole = "player" | "organizer" | "admin";

export function normalizeRole(role: string | null | undefined): UserRole {
  return role === "admin" || role === "organizer" ? role : "player";
}

type PublicUserSource = {
  _id: unknown;
  username: string;
  displayName?: string | null;
  isGuest?: boolean | null;
  role?: string | null;
  twoFactorEnabled?: boolean | null;
  stats?: Partial<{ wins: number; losses: number; draws: number }> | null;
};

export type PublicUser = {
  id: string;
  username: string;
  displayName: string;
  isGuest: boolean;
  role: UserRole;
  twoFactorEnabled: boolean;
  level: number;
  winsToNextLevel: number;
  stats: { wins: number; losses: number; draws: number };
};

/** Safe DTO for a user: no email, password hash, tokens or another player's private data. */
export function toPublicUser(user: PublicUserSource): PublicUser {
  const stats = {
    wins: user.stats?.wins ?? 0,
    losses: user.stats?.losses ?? 0,
    draws: user.stats?.draws ?? 0,
  };
  const { level, winsToNextLevel } = levelProgress(stats.wins);

  return {
    id: String(user._id),
    username: user.username,
    displayName: user.displayName?.trim() || user.username,
    isGuest: user.isGuest ?? false,
    role: normalizeRole(user.role),
    twoFactorEnabled: user.twoFactorEnabled ?? false,
    level,
    winsToNextLevel,
    stats,
  };
}
