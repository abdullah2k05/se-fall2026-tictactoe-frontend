export const CHAT_MIN_INTERVAL_MS = 1000;
export const CHAT_MAX_MESSAGES_PER_MINUTE = 10;
export const CHAT_WINDOW_MS = 60_000;

export type ChatRateLimitResult =
  { allowed: true } | { allowed: false; retryAfterMs: number; message: string };

/** Checks the timestamps already stored for a player before accepting another message. */
export function checkChatRateLimit(
  recentTimestamps: readonly Date[],
  now = Date.now(),
): ChatRateLimitResult {
  const windowStart = now - CHAT_WINDOW_MS;
  const inWindow = recentTimestamps
    .map((timestamp) => timestamp.getTime())
    .filter((timestamp) => Number.isFinite(timestamp) && timestamp >= windowStart);
  const mostRecent = Math.max(...inWindow);

  if (inWindow.length > 0 && now - mostRecent < CHAT_MIN_INTERVAL_MS) {
    return {
      allowed: false,
      retryAfterMs: Math.ceil(CHAT_MIN_INTERVAL_MS - (now - mostRecent)),
      message: "Please wait a second before sending another message.",
    };
  }

  if (inWindow.length >= CHAT_MAX_MESSAGES_PER_MINUTE) {
    const oldestInWindow = Math.min(...inWindow);
    return {
      allowed: false,
      retryAfterMs: Math.max(1, Math.ceil(oldestInWindow + CHAT_WINDOW_MS - now)),
      message: "You can send up to 10 messages per minute.",
    };
  }

  return { allowed: true };
}
