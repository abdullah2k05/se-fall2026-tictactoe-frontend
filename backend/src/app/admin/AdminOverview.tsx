"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Notice } from "@/components/ui/Notice";
import { apiFetch, ApiClientError } from "@/lib/api/client";
import type { UsageStats } from "@/lib/stats/usage";

function Stat({ label, value, note }: { label: string; value: number; note?: string }) {
  return (
    <div className="py-4">
      <dt className="text-[13px] text-muted">{label}</dt>
      <dd className="mt-1 font-mono text-2xl font-semibold tabular-nums">{value}</dd>
      {note && <dd className="mt-0.5 text-xs text-muted">{note}</dd>}
    </div>
  );
}

function shortDay(date: string): string {
  return new Date(`${date}T00:00:00Z`).toLocaleDateString(undefined, {
    weekday: "short",
    timeZone: "UTC",
  });
}

/** Start a new leaderboard season (REQ-ADMIN-6). */
function LeaderboardReset() {
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState<{ tone: "success" | "error"; text: string } | null>(null);

  async function reset() {
    if (
      !window.confirm(
        "Reset the leaderboard? Everybody's ranking starts again from zero. Levels and lifetime statistics are kept.",
      )
    ) {
      return;
    }
    setPending(true);
    setMessage(null);
    try {
      const result = await apiFetch<{ resetAt: string }>("/admin/leaderboard/reset", {
        method: "POST",
      });
      setMessage({
        tone: "success",
        text: `New season started ${new Date(result.resetAt).toLocaleString()}.`,
      });
    } catch (err) {
      setMessage({
        tone: "error",
        text: err instanceof ApiClientError ? err.message : "Could not reset the leaderboard.",
      });
    } finally {
      setPending(false);
    }
  }

  return (
    <section className="space-y-3 border-t border-line pt-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="max-w-prose">
          <h2 className="text-base font-semibold">Leaderboard season</h2>
          <p className="mt-1 text-[15px] text-muted">
            Start a fresh ranking, e.g. for a new term or a class tournament. Players keep their
            levels and lifetime statistics.
          </p>
        </div>
        <Button type="button" variant="danger" size="sm" disabled={pending} onClick={reset}>
          {pending ? "Resetting…" : "Reset leaderboard"}
        </Button>
      </div>
      {message && <Notice tone={message.tone}>{message.text}</Notice>}
    </section>
  );
}

/** Usage statistics from GET /admin/stats (REQ-ADMIN-7). */
export function AdminOverview() {
  const [stats, setStats] = useState<UsageStats | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    apiFetch<UsageStats>("/admin/stats")
      .then((data) => active && setStats(data))
      .catch(
        (err) =>
          active &&
          setError(err instanceof ApiClientError ? err.message : "Could not load the statistics."),
      );
    return () => {
      active = false;
    };
  }, []);

  if (error) return <Notice tone="error">{error}</Notice>;
  if (!stats) {
    return (
      <p role="status" className="text-muted">
        Loading statistics…
      </p>
    );
  }

  const max = Math.max(1, ...stats.gamesPerDay.map((d) => d.count));
  const grid = "grid grid-cols-2 gap-x-6 border-t border-line sm:grid-cols-4";
  return (
    <div className="space-y-8">
      <div>
        <h2 className="mb-1 text-sm font-semibold">Players</h2>
        <dl className={grid}>
          <Stat label="Registered" value={stats.users.registered} />
          <Stat label="Guests" value={stats.users.guests} />
          <Stat label="Active, last 24 h" value={stats.activePlayers24h} />
          <Stat
            label="Blocked"
            value={stats.users.suspended + stats.users.banned}
            note={`${stats.users.suspended} suspended · ${stats.users.banned} banned`}
          />
        </dl>
      </div>

      <div>
        <h2 className="mb-1 text-sm font-semibold">Games</h2>
        <dl className={grid}>
          <Stat
            label="Played"
            value={stats.games.total}
            note={`${stats.games.online} online · ${stats.games.vsComputer} computer`}
          />
          <Stat label="In progress" value={stats.games.inProgress} />
          <Stat label="Waiting for a player" value={stats.games.waiting} />
          <Stat
            label="Tournaments running"
            value={stats.tournaments.running}
            note={`${stats.tournaments.open} upcoming · ${stats.tournaments.finished} finished`}
          />
        </dl>
      </div>

      <section className="border-t border-line pt-5">
        <h2 className="text-base font-semibold">Games per day</h2>
        <div
          className="mt-4 flex h-40 items-end gap-1.5 sm:gap-3"
          role="img"
          aria-label={stats.gamesPerDay.map((d) => `${d.date}: ${d.count}`).join(", ")}
        >
          {stats.gamesPerDay.map((d) => (
            <div
              key={d.date}
              className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1"
            >
              <span className="font-mono text-[11px] text-muted tabular-nums">{d.count}</span>
              <div
                className="w-full max-w-10 rounded-t-sm bg-ink"
                style={{ height: `${(d.count / max) * 100}%`, minHeight: d.count ? 3 : 1 }}
              />
              <span className="truncate text-[11px] text-muted">{shortDay(d.date)}</span>
            </div>
          ))}
        </div>
      </section>

      <LeaderboardReset />
    </div>
  );
}
