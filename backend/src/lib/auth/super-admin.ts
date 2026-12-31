import { getAppEnv } from "@/lib/env";
import { connectToDatabase } from "@/lib/db/mongodb";
import { User } from "@/models/User";
import { hashPassword, verifyPassword } from "./password";

/**
 * The one super admin account. Its email and password come from SUPER_ADMIN_EMAIL and
 * SUPER_ADMIN_PASSWORD. Without them the defaults admin@gmail.com / admin apply, but only outside
 * production: a production site must set its own password, otherwise the super admin is disabled.
 */
export const DEFAULT_SUPER_ADMIN_EMAIL = "admin@gmail.com";
const DEFAULT_SUPER_ADMIN_PASSWORD = "admin";
export const SUPER_ADMIN_USERNAME = "superadmin";

export type SuperAdminConfig = { email: string; password: string };

export function superAdminConfig(
  env: Record<string, string | undefined> = process.env,
  appEnv: string = getAppEnv(),
): SuperAdminConfig | null {
  const email = (env.SUPER_ADMIN_EMAIL?.trim() || DEFAULT_SUPER_ADMIN_EMAIL).toLowerCase();
  const password =
    env.SUPER_ADMIN_PASSWORD || (appEnv === "production" ? "" : DEFAULT_SUPER_ADMIN_PASSWORD);
  return password ? { email, password } : null;
}

export function isSuperAdminEmail(email: string | null | undefined): boolean {
  if (!email) return false;
  const config = superAdminConfig();
  return config ? email.trim().toLowerCase() === config.email : false;
}

/** True when the email belongs to the super admin address, even if the account is disabled. */
export function isReservedEmail(email: string | null | undefined): boolean {
  if (!email) return false;
  const configured = (
    process.env.SUPER_ADMIN_EMAIL?.trim() || DEFAULT_SUPER_ADMIN_EMAIL
  ).toLowerCase();
  return email.trim().toLowerCase() === configured;
}

/**
 * Makes sure the super admin account exists and matches the configuration. Called by the login
 * flow only when the super admin email is used. The account is created on first login; an
 * account that someone registered earlier with this email is taken over (password reset, role set
 * to admin, Google link removed) so the address cannot be used to reach the admin panel.
 */
export async function ensureSuperAdmin(): Promise<void> {
  const config = superAdminConfig();
  if (!config) return;
  await connectToDatabase();

  const user = await User.findOne({ email: config.email }).select("+passwordHash");
  if (!user) {
    await User.create({
      username: SUPER_ADMIN_USERNAME,
      email: config.email,
      passwordHash: hashPassword(config.password),
      displayName: "Super admin",
      role: "admin",
      isGuest: false,
      status: "active",
      // Nobody can read this mailbox, so the account must never wait for an emailed code.
      emailVerified: true,
      twoFactorEnabled: false,
    });
    await demoteOtherAdmins();
    return;
  }

  let changed = false;
  if (user.role !== "admin") {
    user.role = "admin";
    changed = true;
  }
  if (user.status !== "active") {
    user.status = "active";
    changed = true;
  }
  if (user.emailVerified !== true || user.twoFactorEnabled) {
    user.emailVerified = true;
    user.twoFactorEnabled = false;
    changed = true;
  }
  if (user.googleId) {
    user.googleId = undefined;
    changed = true;
  }
  if (!verifyPassword(config.password, user.passwordHash)) {
    user.passwordHash = hashPassword(config.password);
    changed = true;
  }
  if (changed) await user.save();
  await demoteOtherAdmins();
}

/**
 * Only the configured super admin keeps the admin role. Older admin accounts (from before the
 * organizer role existed) become organizers: they keep tournament access, not the admin panel.
 */
export function shouldDemoteAdmin(user: { role?: string | null; email?: string | null }): boolean {
  return user.role === "admin" && !isSuperAdminEmail(user.email);
}

/** Turns every admin account except the configured super admin into an organizer. */
export async function demoteOtherAdmins(): Promise<void> {
  await connectToDatabase();
  const config = superAdminConfig();
  await User.updateMany(
    config ? { role: "admin", email: { $ne: config.email } } : { role: "admin" },
    { $set: { role: "organizer" } },
  );
}
