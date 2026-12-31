import { z } from "zod";

const username = z
  .string()
  .regex(/^[A-Za-z0-9_]{3,20}$/, "Use 3-20 letters, numbers or underscores.");

const newPassword = z.string().min(8, "Password must be at least 8 characters.");

/** Registration body: a unique username, a valid email and a password of at least 8 characters. */
export const registerSchema = z.object({
  username,
  email: z.email("Enter a valid email address."),
  password: newPassword,
});

/** POST /auth/password/forgot (REQ-ACC-5). */
export const forgotPasswordSchema = z.object({ email: z.email("Enter a valid email address.") });

/** POST /auth/password/reset: the token from the emailed link and the new password. */
export const resetPasswordSchema = z.object({
  token: z.string().min(20).max(200),
  password: newPassword,
});

/** Login body: `identifier` is either a username or an email address. */
export const loginSchema = z.object({
  identifier: z.string().min(1),
  password: z.string().min(1),
});

export const adminUsersQuerySchema = z.object({
  q: z.string().trim().max(100).default(""),
  page: z.coerce.number().int().min(1).default(1),
});

export const adminUserStatusSchema = z.object({
  status: z.enum(["active", "suspended", "banned"]),
});

/**
 * PATCH /admin/users/{id}: any of the account status, a forced new username (REQ-ADMIN-4) and the
 * chat mute set after reported abuse (REQ-ADMIN-3).
 */
export const adminUserUpdateSchema = z
  .object({
    status: z.enum(["active", "suspended", "banned"]).optional(),
    username: username.optional(),
    chatMuted: z.boolean().optional(),
  })
  .refine(
    (body) =>
      body.status !== undefined || body.username !== undefined || body.chatMuted !== undefined,
    "Send a status, a username or chatMuted.",
  );

export type AdminUserUpdateInput = z.infer<typeof adminUserUpdateSchema>;

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type AdminUsersQuery = z.infer<typeof adminUsersQuerySchema>;
export type AdminUserStatusInput = z.infer<typeof adminUserStatusSchema>;

export const adminUserRoleSchema = z.object({
  role: z.enum(["player", "organizer"]),
});
