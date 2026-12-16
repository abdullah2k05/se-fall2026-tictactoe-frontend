import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";

const SALT_BYTES = 16;
const KEY_BYTES = 64;
const PREFIX = "scrypt";
const SALT_PATTERN = /^[0-9a-f]{32}$/i;
const HASH_PATTERN = /^[0-9a-f]{128}$/i;

/** Hashes a password with scrypt and a random 16-byte salt (REQ-ACC-1). */
export function hashPassword(password: string): string {
  const salt = randomBytes(SALT_BYTES).toString("hex");
  const hash = scryptSync(password, salt, KEY_BYTES).toString("hex");
  return `${PREFIX}$${salt}$${hash}`;
}

/** Constant-time check of a password against a stored `scrypt$salt$hash` value. */
export function verifyPassword(password: string, stored: string | null | undefined): boolean {
  if (!stored) return false;

  const [prefix, salt, hash, ...rest] = stored.split("$");
  if (prefix !== PREFIX || rest.length > 0) return false;
  if (!salt || !SALT_PATTERN.test(salt) || !hash || !HASH_PATTERN.test(hash)) return false;

  const expected = Buffer.from(hash, "hex");
  const actual = scryptSync(password, salt, KEY_BYTES);
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}
