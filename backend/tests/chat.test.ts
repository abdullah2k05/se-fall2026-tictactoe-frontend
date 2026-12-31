import { describe, expect, it } from "vitest";
import { filterOffensiveWords } from "@/lib/chat/filter";
import { checkChatRateLimit } from "@/lib/chat/rate-limit";

describe("filterOffensiveWords", () => {
  it("masks English and Urdu-in-Latin words case-insensitively", () => {
    expect(filterOffensiveWords("What the FUCK, chutiya?")).toBe("What the ****, *******?");
    expect(filterOffensiveWords("MADARCHOD!")).toBe("*********!");
  });

  it("replaces only whole words", () => {
    expect(filterOffensiveWords("shitty, unfuckable, and shit.")).toBe(
      "shitty, unfuckable, and ****.",
    );
  });

  it("leaves ordinary text unchanged", () => {
    expect(filterOffensiveWords("Good game! Nice move.")).toBe("Good game! Nice move.");
  });
});

describe("checkChatRateLimit", () => {
  const now = 120_000;

  it("allows a first message and a message after one second", () => {
    expect(checkChatRateLimit([], now)).toEqual({ allowed: true });
    expect(checkChatRateLimit([new Date(now - 1000)], now)).toEqual({ allowed: true });
  });

  it("requires at least one second between messages", () => {
    expect(checkChatRateLimit([new Date(now - 999)], now)).toMatchObject({
      allowed: false,
      retryAfterMs: 1,
      message: "Please wait a second before sending another message.",
    });
  });

  it("limits a player to ten messages in the last minute", () => {
    const recent = Array.from({ length: 10 }, (_, index) => new Date(now - 2000 - index * 1000));
    expect(checkChatRateLimit(recent, now)).toMatchObject({
      allowed: false,
      message: "You can send up to 10 messages per minute.",
    });
  });

  it("ignores messages older than one minute", () => {
    expect(checkChatRateLimit([new Date(now - 60_001)], now)).toEqual({ allowed: true });
  });
});
