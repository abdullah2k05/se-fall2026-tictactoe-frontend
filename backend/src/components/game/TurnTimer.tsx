"use client";

import { useEffect, useState } from "react";
import { secondsLeft } from "@/lib/games/clock";
import { TURN_DURATION_MS } from "@/lib/games/turn";

const TURN_SECONDS = TURN_DURATION_MS / 1000;

/** Countdown to the current turn's deadline (REQ-GAME-12): a thin bar and the seconds left. */
export function TurnTimer({ deadline, yourTurn }: { deadline: string | null; yourTurn: boolean }) {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!deadline) return;
    const timer = window.setInterval(() => setNow(Date.now()), 250);
    return () => window.clearInterval(timer);
  }, [deadline]);

  const left = secondsLeft(deadline, now);
  if (left === null) return null;

  const urgent = left <= 10;
  const share = Math.min(1, left / TURN_SECONDS);
  return (
    <div className="flex items-center gap-3" aria-live={urgent ? "assertive" : "off"}>
      <div className="h-1 flex-1 overflow-hidden rounded-full bg-line" aria-hidden="true">
        <div
          className={`h-full rounded-full transition-[width] duration-300 ease-linear ${urgent ? "bg-bad" : "bg-ink/70"}`}
          style={{ width: `${share * 100}%` }}
        />
      </div>
      <p
        className={`w-24 text-right font-mono text-xs tabular-nums ${urgent ? "text-bad" : "text-muted"}`}
      >
        {yourTurn ? "you" : "them"} · {left}s
      </p>
    </div>
  );
}
