import { describe, expect, it } from "vitest";
import {
  getQueueResponse,
  isOlderQueueEntry,
  isQueueClaimStale,
  QUEUE_CLAIM_TIMEOUT_MS,
} from "@/lib/matchmaking/queue";

describe("quick-match queue state", () => {
  it("reports idle when a player has no queue entry", () => {
    expect(getQueueResponse(null, false)).toEqual({ status: "idle" });
  });

  it("reports waiting for an unclaimed entry or a claim still in progress", () => {
    const entry = {
      id: "queue-1",
      user: "user-1",
      matchedGame: null,
      createdAt: new Date("2026-11-27T12:00:00.000Z"),
    };
    expect(getQueueResponse(entry, false)).toEqual({ status: "waiting" });
    expect(getQueueResponse({ ...entry, matchedGame: "claim-token" }, false)).toEqual({
      status: "waiting",
    });
  });

  it("returns the matched game id once the game exists", () => {
    expect(
      getQueueResponse(
        {
          id: "queue-1",
          user: "user-1",
          matchedGame: "game-1",
          createdAt: new Date("2026-11-27T12:00:00.000Z"),
        },
        true,
      ),
    ).toEqual({ status: "matched", gameId: "game-1" });
  });

  it("compares queue entries oldest first with user id as a stable tie-breaker", () => {
    const sharedTime = new Date("2026-11-27T12:00:00.000Z");
    expect(
      isOlderQueueEntry({ id: "a", createdAt: sharedTime }, { id: "b", createdAt: sharedTime }),
    ).toBe(true);
    expect(
      isOlderQueueEntry({ id: "b", createdAt: sharedTime }, { id: "a", createdAt: sharedTime }),
    ).toBe(false);
    expect(
      isOlderQueueEntry(
        { id: "z", createdAt: new Date(sharedTime.getTime() - 1) },
        { id: "a", createdAt: sharedTime },
      ),
    ).toBe(true);
  });

  it("expires abandoned atomic claims after the claim timeout", () => {
    const now = 100_000;
    expect(isQueueClaimStale(new Date(now - QUEUE_CLAIM_TIMEOUT_MS), now)).toBe(true);
    expect(isQueueClaimStale(new Date(now - QUEUE_CLAIM_TIMEOUT_MS + 1), now)).toBe(false);
  });
});
