/** Normalize pasted invite codes so case and whitespace do not block a join attempt. */
export function normalizeInviteCode(code: string): string {
  return code.replace(/\s+/g, "").toUpperCase();
}
