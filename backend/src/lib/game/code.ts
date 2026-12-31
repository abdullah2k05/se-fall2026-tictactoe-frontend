/**
 * Short game codes that players can share (REQ-GAME-3, REQ-GAME-4).
 * Letters and digits that are easy to mix up (0/O, 1/I/L) are left out.
 */
const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
export const GAME_CODE_LENGTH = 6;

export function generateGameCode(rng: () => number = Math.random): string {
  let code = "";
  for (let i = 0; i < GAME_CODE_LENGTH; i++) {
    code += ALPHABET[Math.min(ALPHABET.length - 1, Math.floor(rng() * ALPHABET.length))];
  }
  return code;
}

/** Cleans what a player typed (spaces, lower case) and returns null if it cannot be a code. */
export function normalizeGameCode(input: string): string | null {
  const code = input.replace(/[\s-]/g, "").toUpperCase();
  const valid =
    code.length === GAME_CODE_LENGTH && [...code].every((char) => ALPHABET.includes(char));
  return valid ? code : null;
}
