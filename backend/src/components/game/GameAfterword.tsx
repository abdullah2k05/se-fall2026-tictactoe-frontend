"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Notice } from "@/components/ui/Notice";
import { apiFetch } from "@/lib/api/client";
import type { PublicUser } from "@/lib/users/public";

/** Stats are saved just after the game ends, so the new level can take a moment to appear. */
const CHECKS = 4;
const CHECK_EVERY_MS = 1200;

/**
 * Shown under a finished game. Tells a registered player who just reached a new level
 * (REQ-LEVEL-4) and reminds a guest that an account earns levels (REQ-LEVEL-7).
 */
export function GameAfterword({ won, startLevel }: { won: boolean; startLevel: number | null }) {
  const router = useRouter();
  const [state, setState] = useState<{ guest: boolean; newLevel: number | null } | null>(null);

  useEffect(() => {
    let active = true;
    let timer: number | undefined;
    let attempt = 0;

    async function check() {
      attempt += 1;
      try {
        const me = await apiFetch<PublicUser>("/users/me");
        if (!active) return;
        const levelledUp = won && startLevel !== null && me.level > startLevel;
        setState({ guest: me.isGuest, newLevel: levelledUp ? me.level : null });
        if (levelledUp) router.refresh(); // the header shows the level too
        const keepChecking = won && !me.isGuest && startLevel !== null && !levelledUp;
        if (keepChecking && attempt < CHECKS) timer = window.setTimeout(check, CHECK_EVERY_MS);
      } catch {
        // Not logged in any more, or offline: nothing to add under the game.
      }
    }

    void check();
    return () => {
      active = false;
      if (timer !== undefined) window.clearTimeout(timer);
    };
  }, [won, startLevel, router]);

  if (!state) return null;

  if (state.guest) {
    return (
      <Notice tone="info">
        Guest games are not counted.{" "}
        <Link href="/register" className="font-medium underline underline-offset-2">
          Create an account
        </Link>{" "}
        to earn levels and a place on the leaderboard.
      </Notice>
    );
  }

  if (state.newLevel !== null) {
    return (
      <div role="status" className="border-y border-line py-4 text-center">
        <p className="font-mono text-xs tracking-widest text-muted uppercase">Level up</p>
        <p className="mt-1 text-2xl font-semibold">You reached level {state.newLevel}</p>
      </div>
    );
  }

  return null;
}
