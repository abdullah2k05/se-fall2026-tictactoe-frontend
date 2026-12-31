/**
 * Reasons a Google sign-in can fail, with the text shown on the login page.
 * No server-only imports here, so the login page (a client component) can use it.
 */
export const GOOGLE_ERROR_MESSAGES = {
  NOT_CONFIGURED: "Google sign-in is not set up on this site yet.",
  ACCESS_DENIED: "Google sign-in was cancelled.",
  STATE_MISMATCH: "The sign-in took too long or came from another window. Please try again.",
  TOKEN_EXCHANGE_FAILED: "Google did not accept the sign-in. Please try again.",
  INVALID_ID_TOKEN: "Google sent an answer we could not trust. Please try again.",
  EMAIL_NOT_VERIFIED: "Your Google email address is not verified, so we cannot use it to sign in.",
  ACCOUNT_BLOCKED: "This account is suspended or banned.",
  RESERVED_EMAIL: "This email address is reserved. Please sign in with another account.",
  SERVER_ERROR: "Something went wrong on our side. Please try again.",
} as const;

export type GoogleErrorCode = keyof typeof GOOGLE_ERROR_MESSAGES;

export function googleErrorMessage(code: string | null): string | null {
  if (!code) return null;
  return code in GOOGLE_ERROR_MESSAGES
    ? GOOGLE_ERROR_MESSAGES[code as GoogleErrorCode]
    : GOOGLE_ERROR_MESSAGES.SERVER_ERROR;
}
