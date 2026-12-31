"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Notice, Tag } from "@/components/ui/Notice";
import { ApiClientError, apiFetch } from "@/lib/api/client";
import type { TournamentList, TournamentSummary } from "@/lib/tournaments/service";

function formatDate(value: string | null): string {
  if (!value) return "Start time to be announced";
  return new Date(value).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
}

function TournamentRow({
  item,
  busy,
  onRegister,
  onWithdraw,
}: {
  item: TournamentSummary;
  busy: boolean;
  onRegister: (id: string) => void;
  onWithdraw: (id: string) => void;
}) {
  return (
    <li className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0 space-y-1">
        <p className="flex flex-wrap items-center gap-2">
          <Link
            href={`/tournaments/${item.id}`}
            className="font-medium underline-offset-2 hover:underline"
          >
            {item.name}
          </Link>
          {item.status === "cancelled" && <Tag tone="bad">cancelled</Tag>}
          {item.requestStatus === "accepted" && <Tag tone="ok">you are in</Tag>}
          {item.requestStatus === "pending" && <Tag tone="warn">request sent</Tag>}
          {item.requestStatus === "declined" && <Tag tone="bad">request declined</Tag>}
        </p>
        <p className="text-[13px] text-muted">
          <span className="font-mono">
            {item.playerCount}/{item.maxPlayers}
          </span>{" "}
          players · {formatDate(item.startsAt)}
          {item.organizerName ? ` · by ${item.organizerName}` : ""}
        </p>
        {item.championName && (
          <p className="text-[13px]">
            Winner: <span className="font-medium">{item.championName}</span>
          </p>
        )}
      </div>
      <div className="flex shrink-0 gap-2">
        {item.registrationOpen && item.requestStatus === "accepted" && (
          <Button
            type="button"
            size="sm"
            variant="secondary"
            disabled={busy}
            onClick={() => onWithdraw(item.id)}
          >
            Withdraw
          </Button>
        )}
        {item.registrationOpen && item.requestStatus === "pending" && (
          <Button
            type="button"
            size="sm"
            variant="secondary"
            disabled={busy}
            onClick={() => onWithdraw(item.id)}
          >
            Cancel request
          </Button>
        )}
        {item.registrationOpen && item.requestStatus === "none" && (
          <Button type="button" size="sm" disabled={busy} onClick={() => onRegister(item.id)}>
            Request to join
          </Button>
        )}
        <Link
          href={`/tournaments/${item.id}`}
          className="inline-flex h-8 items-center text-[13px] text-muted hover:text-ink sm:px-2"
        >
          Bracket →
        </Link>
      </div>
    </li>
  );
}

/** GET /tournaments with register / withdraw controls (REQ-TOUR-2, 3). */
export function TournamentsPanel() {
  const [data, setData] = useState<TournamentList | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setData(await apiFetch<TournamentList>("/tournaments"));
      setError(null);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Could not load tournaments.");
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => void load(), 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  async function changeRegistration(id: string, method: "POST" | "DELETE") {
    setBusyId(id);
    setError(null);
    try {
      await apiFetch(`/tournaments/${encodeURIComponent(id)}/register`, { method });
      await load();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Could not update registration.");
    } finally {
      setBusyId(null);
    }
  }

  const sections: { title: string; empty: string; items: TournamentSummary[] }[] = [
    { title: "Running now", empty: "Nothing is running.", items: data?.running ?? [] },
    { title: "Upcoming", empty: "No upcoming tournaments yet.", items: data?.upcoming ?? [] },
    { title: "Finished", empty: "None finished yet.", items: data?.finished ?? [] },
  ];

  return (
    <div className="space-y-8">
      {error && <Notice tone="error">{error}</Notice>}
      {!data && !error && (
        <p role="status" className="text-muted">
          Loading tournaments…
        </p>
      )}
      {data &&
        sections.map((section) => (
          <section key={section.title} className="border-t border-line pt-4">
            <h2 className="flex items-baseline gap-2 text-base font-semibold">
              {section.title}
              <span className="font-mono text-xs font-normal text-muted">
                {section.items.length}
              </span>
            </h2>
            {section.items.length === 0 ? (
              <p className="py-3 text-[15px] text-muted">{section.empty}</p>
            ) : (
              <ul className="divide-y divide-line">
                {section.items.map((item) => (
                  <TournamentRow
                    key={item.id}
                    item={item}
                    busy={busyId === item.id}
                    onRegister={(id) => void changeRegistration(id, "POST")}
                    onWithdraw={(id) => void changeRegistration(id, "DELETE")}
                  />
                ))}
              </ul>
            )}
          </section>
        ))}
    </div>
  );
}
