"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { ButtonLink } from "@/components/ui/Button";
import { Notice, Tag } from "@/components/ui/Notice";
import { ApiClientError, apiFetch } from "@/lib/api/client";
import type { TournamentView } from "@/lib/tournaments/service";

/** The bracket and live games change during a tournament, so refresh on a short interval. */
const REFRESH_MS = 5_000;

type Match = TournamentView["matches"][number];

function roundName(round: number, total: number): string {
  const fromEnd = total - round;
  if (fromEnd === 0) return "Final";
  if (fromEnd === 1) return "Semi-finals";
  if (fromEnd === 2) return "Quarter-finals";
  return `Round ${round}`;
}

function MatchCard({ match, cancelled }: { match: Match; cancelled: boolean }) {
  const decided = match.winner !== null;
  const line = (id: string | null, name: string | null) => {
    const won = id !== null && match.winner === id;
    const lost = decided && id !== null && !won;
    return (
      <div
        className={`flex items-center justify-between gap-2 px-3 py-2 text-sm ${won ? "font-semibold" : ""} ${lost ? "text-muted line-through decoration-line-strong" : ""}`}
      >
        <span className="truncate">{name ?? (id ? "Player" : "bye")}</span>
        {won && <span className="font-mono text-xs text-ok">won</span>}
      </div>
    );
  };

  const live = !cancelled && match.gameId && !decided;
  return (
    <div className="rounded-md border border-line bg-surface">
      {line(match.a, match.aName)}
      <div className="border-t border-line" />
      {line(match.b, match.bName)}
      <div className="flex items-center justify-between border-t border-line px-3 py-1.5 text-[12px] text-muted">
        <span>Match {match.index + 1}</span>
        {live ? (
          <Link
            href={`/game/${match.gameId}`}
            className="font-medium text-ink underline underline-offset-2"
          >
            Watch live
          </Link>
        ) : cancelled && !decided ? (
          <span>cancelled</span>
        ) : match.bye ? (
          <span>bye</span>
        ) : decided ? (
          match.gameId ? (
            <Link href={`/game/${match.gameId}`} className="underline-offset-2 hover:underline">
              Final board
            </Link>
          ) : (
            <span>done</span>
          )
        ) : (
          <span>waiting</span>
        )}
      </div>
    </div>
  );
}

/** GET /tournaments/{id}: bracket by round, live-game links and the champion. */
export function TournamentDetail({ id }: { id: string }) {
  const [data, setData] = useState<TournamentView | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setData(await apiFetch<TournamentView>(`/tournaments/${encodeURIComponent(id)}`));
      setError(null);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Could not load the tournament.");
    }
  }, [id]);

  useEffect(() => {
    const initial = window.setTimeout(() => void load(), 0);
    const timer = window.setInterval(() => void load(), REFRESH_MS);
    return () => {
      window.clearTimeout(initial);
      window.clearInterval(timer);
    };
  }, [load]);

  if (error && !data) return <Notice tone="error">{error}</Notice>;
  if (!data) return <p className="text-muted">Loading tournament…</p>;

  const rounds = new Map<number, Match[]>();
  for (const match of data.matches) {
    rounds.set(match.round, [...(rounds.get(match.round) ?? []), match]);
  }
  const roundList = [...rounds.entries()].sort(([a], [b]) => a - b);
  const statusTone =
    data.status === "running"
      ? "ok"
      : data.status === "cancelled"
        ? "bad"
        : data.status === "open"
          ? "warn"
          : "neutral";

  return (
    <div className="space-y-8">
      {error && <Notice tone="error">{error}</Notice>}

      <div className="space-y-3">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">{data.name}</h1>
          <Tag tone={statusTone}>{data.status === "open" ? "upcoming" : data.status}</Tag>
        </div>
        <p className="text-[15px] text-muted">
          <span className="font-mono">
            {data.playerCount}/{data.maxPlayers}
          </span>{" "}
          players
          {data.startsAt
            ? ` · starts ${new Date(data.startsAt).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })}`
            : ""}
          {data.organizerName ? ` · organised by ${data.organizerName}` : ""}
        </p>
        {data.canManage && (
          <ButtonLink href="/organizer" variant="secondary" size="sm">
            Manage this tournament
          </ButtonLink>
        )}
      </div>

      {data.champion && (
        <div role="status" className="border-y border-line py-5">
          <p className="font-mono text-xs tracking-widest text-muted uppercase">Champion</p>
          <p className="mt-1 text-2xl font-semibold">{data.champion.name}</p>
        </div>
      )}

      {data.requestStatus === "pending" && (
        <Notice tone="warn">
          Your request is waiting for the organizer. You will get an email when they answer.
        </Notice>
      )}
      {data.requestStatus === "declined" && (
        <Notice tone="error">The organizer declined your request to join.</Notice>
      )}
      {data.requestStatus === "accepted" && data.status === "open" && (
        <Notice tone="success">
          You are in. We will email you when your match is ready; open it within 3 minutes or you
          lose by walkover.
        </Notice>
      )}

      <section className="space-y-4">
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="text-base font-semibold">Bracket</h2>
          {data.status === "running" && (
            <p className="text-[13px] text-muted">Updates every 5 seconds</p>
          )}
        </div>
        {data.matches.length === 0 ? (
          <p className="text-[15px] text-muted">The bracket is drawn when the tournament starts.</p>
        ) : (
          <div className="-mx-4 overflow-x-auto px-4 pb-2 sm:mx-0 sm:px-0">
            <div className="flex gap-4 sm:gap-6">
              {roundList.map(([round, matches]) => (
                <div key={round} className="flex w-56 shrink-0 flex-col gap-3 sm:w-60">
                  <h3 className="text-[13px] font-medium text-muted">
                    {roundName(round, roundList.length)}
                  </h3>
                  <div className="flex flex-1 flex-col justify-around gap-3">
                    {matches
                      .slice()
                      .sort((a, b) => a.index - b.index)
                      .map((match) => (
                        <MatchCard
                          key={`${match.round}-${match.index}`}
                          match={match}
                          cancelled={data.status === "cancelled"}
                        />
                      ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      <section className="border-t border-line pt-4">
        <h2 className="mb-2 text-base font-semibold">Players</h2>
        <p className="text-[15px] text-muted">
          {data.players.map((player) => player.username).join(", ") || "No players yet"}
        </p>
      </section>
    </div>
  );
}
