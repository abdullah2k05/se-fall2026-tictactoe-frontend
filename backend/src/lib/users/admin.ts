import { isValidObjectId, type HydratedDocument } from "mongoose";
import { ApiError } from "@/lib/api/errors";
import { connectToDatabase } from "@/lib/db/mongodb";
import { levelProgress } from "@/lib/game/level";
import { User, type UserDoc } from "@/models/User";
import { demoteOtherAdmins, isSuperAdminEmail } from "@/lib/auth/super-admin";
import { normalizeRole, type UserRole } from "./public";

export const ADMIN_PAGE_SIZE = 20;
export const USER_STATUSES = ["active", "suspended", "banned"] as const;
export type UserStatus = (typeof USER_STATUSES)[number];

type UserLike = {
  _id: unknown;
  username: string;
  email?: string | null;
  displayName?: string | null;
  isGuest?: boolean | null;
  role?: string | null;
  status?: string | null;
  chatMuted?: boolean | null;
  stats?: Partial<{ wins: number; losses: number; draws: number }> | null;
};

export type AdminUser = {
  id: string;
  username: string;
  email: string | null;
  displayName: string;
  isGuest: boolean;
  role: UserRole;
  status: UserStatus;
  chatMuted: boolean;
  level: number;
};

export function toAdminUser(user: UserLike): AdminUser {
  const status = USER_STATUSES.includes(user.status as UserStatus)
    ? (user.status as UserStatus)
    : "active";
  const { level } = levelProgress(user.stats?.wins ?? 0);

  return {
    id: String(user._id),
    username: user.username,
    email: user.email ?? null,
    displayName: user.displayName?.trim() || user.username,
    isGuest: user.isGuest ?? false,
    role: normalizeRole(user.role),
    status,
    chatMuted: user.chatMuted ?? false,
    level,
  };
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function buildUserFilter(query: string) {
  const q = query.trim();
  if (!q) return {};
  const pattern = new RegExp(escapeRegExp(q), "i");
  return { $or: [{ username: pattern }, { email: pattern }] };
}

export async function listAdminUsers(query: string, page = 1) {
  await connectToDatabase();
  // Old admin accounts show (and act) as organizers; only the configured super admin stays admin.
  await demoteOtherAdmins();
  const filter = buildUserFilter(query);
  const total = await User.countDocuments(filter);
  const users = await User.find(filter)
    .sort({ createdAt: -1 })
    .skip((page - 1) * ADMIN_PAGE_SIZE)
    .limit(ADMIN_PAGE_SIZE)
    .lean();

  return {
    users: users.map((user) => toAdminUser(user)),
    total,
    page,
    pageSize: ADMIN_PAGE_SIZE,
    totalPages: Math.max(1, Math.ceil(total / ADMIN_PAGE_SIZE)),
  };
}

export async function setUserStatus(
  id: string,
  status: UserStatus,
  adminId: string,
): Promise<AdminUser> {
  if (!isValidObjectId(id)) throw new ApiError("VALIDATION_ERROR", "Invalid user id.");
  await connectToDatabase();

  const user = await User.findById(id);
  if (!user) throw new ApiError("NOT_FOUND", "That user was not found.");
  if (user._id.toString() === adminId) {
    throw new ApiError("FORBIDDEN", "You cannot change your own status.");
  }

  user.status = status;
  await user.save();
  return toAdminUser(user as HydratedDocument<UserDoc>);
}

/**
 * PATCH /admin/users/{id}: status, a forced new username (REQ-ADMIN-4) and the chat mute
 * (REQ-ADMIN-3). A new username also replaces the display name, which may be the offensive part.
 */
export async function updateAdminUser(
  id: string,
  input: { status?: UserStatus; username?: string; chatMuted?: boolean },
  adminId: string,
): Promise<AdminUser> {
  if (!isValidObjectId(id)) throw new ApiError("VALIDATION_ERROR", "Invalid user id.");
  await connectToDatabase();

  const user = await User.findById(id);
  if (!user) throw new ApiError("NOT_FOUND", "That user was not found.");
  if (user._id.toString() === adminId && (input.status || input.chatMuted)) {
    throw new ApiError("FORBIDDEN", "You cannot block or mute your own account.");
  }

  if (input.username !== undefined && input.username !== user.username) {
    const taken = await User.exists({
      _id: { $ne: user._id },
      username: new RegExp(`^${escapeRegExp(input.username)}$`, "i"),
    });
    if (taken) throw new ApiError("CONFLICT", "That username is already taken.");
    user.username = input.username;
    user.displayName = input.username;
  }
  if (input.status !== undefined) user.status = input.status;
  if (input.chatMuted !== undefined) user.chatMuted = input.chatMuted;

  await user.save();
  return toAdminUser(user as HydratedDocument<UserDoc>);
}

/**
 * The super admin decides who may organise tournaments. Organizers can create and manage their
 * own tournaments but cannot open the admin panel or see other users' data.
 */
export async function setUserRole(id: string, role: "player" | "organizer"): Promise<AdminUser> {
  if (!isValidObjectId(id)) throw new ApiError("VALIDATION_ERROR", "Invalid user id.");
  await connectToDatabase();

  const user = await User.findById(id);
  if (!user) throw new ApiError("NOT_FOUND", "That user was not found.");
  if (isSuperAdminEmail(user.email)) {
    throw new ApiError("FORBIDDEN", "The super admin cannot be changed.");
  }
  if (user.isGuest) throw new ApiError("CONFLICT", "Guests cannot organise tournaments.");
  if (!user.email) throw new ApiError("CONFLICT", "The organizer needs an account with an email.");

  user.role = role;
  await user.save();
  return toAdminUser(user as HydratedDocument<UserDoc>);
}
