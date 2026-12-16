"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Field, Input } from "@/components/ui/Field";
import { Notice, Tag } from "@/components/ui/Notice";
import { ApiClientError, apiFetch } from "@/lib/api/client";
import type { TournamentView } from "@/lib/tournaments/service";

function JoinRequests({
  tournament,
  busy,
  onDecide,
}: {
  tournament: TournamentView;
  busy: boolean;
  onDecide: (userId: string, decision: "accept" | "decline") => void;
}) {
  const pending = tournament.requests.filter((request) => request.status === "pending");
  const declined = tournament.requests.filter((request) => request.status === "declined");
  return (
    <div className="space-y-2">
      <p className="text-sm font-medium">
        Join requests <span className="font-mono text-xs text-muted">{pending.length}</span>
      </p>
      {pending.length === 0 && <p className="text-[13px] text-muted">No requests waiting.</p>}
      {pending.map((request) => (
        <div
          key={request.userId}
          className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-line bg-surface px-3 py-2"
        >
          <div className="min-w-0">
            <p className="truncate text-sm font-medium">{request.username}</p>
            <p className="truncate text-xs text-muted">{request.email ?? "no email"}</p>
          </div>
          <div className="flex gap-1.5">
            <Button
              type="button"
              size="sm"
              disabled={busy}
              onClick={() => onDecide(request.userId, "accept")}
            >
              Accept
            </Button>
            <Button
              type="button"
              size="sm"
              variant="secondary"
              disabled={busy}
              onClick={() => onDecide(request.userId, "decline")}
            >
              Decline
            </Button>
          </div>
        </div>
      ))}
      {declined.length > 0 && (
        <p className="text-xs text-muted">
          Declined: {declined.map((request) => request.username).join(", ")}
        </p>
      )}
    </div>
  );
}

/** Create tournaments, answer join requests, start or cancel (REQ-TOUR-1, 4). */
export function OrganizerPanel() {
  const [name, setName] = useState("");
  const [startsAt, setStartsAt] = useState("");
  const [maxPlayers, setMaxPlayers] = useState("8");
  const [items, setItems] = useState<TournamentView[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setItems(await apiFetch<TournamentView[]>("/organizer/tournaments"));
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Could not load tournaments.");
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => void load(), 0);
    const poll = window.setInterval(() => void load(), 10_000);
    return () => {
      window.clearTimeout(timer);
      window.clearInterval(poll);
    };
  }, [load]);

  async function run(key: string, path: string, body?: unknown, confirmText?: string) {
    if (confirmText && !window.confirm(confirmText)) return;
    setBusyId(key);
    setError(null);
    try {
      await apiFetch(path, {
        method: "POST",
        body: body === undefined ? undefined : JSON.stringify(body),
      });
      await load();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "That did not work.");
    } finally {
      setBusyId(null);
    }
  }

  async function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const date = new Date(startsAt);
    if (!startsAt || Number.isNaN(date.getTime())) {
      setError("Choose a valid start date and time.");
      return;
    }
    await run("create", "/organizer/tournaments", {
      name: name.trim(),
      startsAt: date.toISOString(),
      maxPlayers: Number(maxPlayers),
    });
    setName("");
    setStartsAt("");
  }

  return (
    <div className="space-y-8">
      {error && <Notice tone="error">{error}</Notice>}

      <section className="rounded-lg border border-line bg-surface p-4 sm:p-5">
        <h2 className="mb-4 text-base font-semibold">New tournament</h2>
        <form
          onSubmit={(event) => void create(event)}
          className="grid gap-4 sm:grid-cols-[minmax(0,2fr)_minmax(0,1.3fr)_7rem_auto] sm:items-end"
        >
          <Field label="Name">
            <Input
              value={name}
              onChange={(event) => setName(event.target.value)}
              minLength={3}
              maxLength={60}
              placeholder="Friday Cup"
              required
            />
          </Field>
          <Field label="Starts at">
            <Input
              type="datetime-local"
              value={startsAt}
              onChange={(event) => setStartsAt(event.target.value)}
              required
            />
          </Field>
          <Field label="Max players">
            <Input
              type="number"
              min={2}
              max={64}
              value={maxPlayers}
              onChange={(event) => setMaxPlayers(event.target.value)}
              required
            />
          </Field>
          <Button type="submit" disabled={busyId === "create"}>
            {busyId === "create" ? "Creating…" : "Create"}
          </Button>
        </form>
      </section>

      <section>
        <h2 className="mb-1 text-base font-semibold">Your tournaments</h2>
        {items.length === 0 ? (
          <p className="border-t border-line py-4 text-[15px] text-muted">
            You have not created a tournament yet.
          </p>
        ) : (
          <ul className="divide-y divide-line border-y border-line">
            {items.map((item) => (
              <li key={item.id} className="space-y-4 py-5">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0">
                    <p className="flex flex-wrap items-center gap-2">
                      <span className="font-medium">{item.name}</span>
                      <Tag
                        tone={
                          item.status === "running"
                            ? "ok"
                            : item.status === "cancelled"
                              ? "bad"
                              : item.status === "open"
                                ? "warn"
                                : "neutral"
                        }
                      >
                        {item.status === "open" ? "upcoming" : item.status}
                      </Tag>
                    </p>
                    <p className="text-[13px] text-muted">
                      <span className="font-mono">
                        {item.playerCount}/{item.maxPlayers}
                      </span>{" "}
                      players ·{" "}
                      {item.startsAt ? new Date(item.startsAt).toLocaleString() : "no start time"}
                      {item.organizerName ? ` · by ${item.organizerName}` : ""}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    <ButtonLink href={`/tournaments/${item.id}`} size="sm" variant="ghost">
                      Bracket
                    </ButtonLink>
                    {item.status === "open" && (
                      <>
                        <Button
                          type="button"
                          size="sm"
                          disabled={busyId === item.id || item.playerCount < 2}
                          onClick={() =>
                            void run(item.id, `/organizer/tournaments/${item.id}/start`)
                          }
                        >
                          Start now
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="danger"
                          disabled={busyId === item.id}
                          onClick={() =>
                            void run(
                              item.id,
                              `/organizer/tournaments/${item.id}/cancel`,
                              undefined,
                              "Cancel this tournament? This cannot be undone.",
                            )
                          }
                        >
                          Cancel
                        </Button>
                      </>
                    )}
                  </div>
                </div>
                {item.status === "open" && (
                  <div className="space-y-3">
                    <p className="text-[13px] text-muted">
                      Players:{" "}
                      <span className="text-ink">
                        {item.players.map((player) => player.username).join(", ") || "none yet"}
                      </span>
                    </p>
                    <JoinRequests
                      tournament={item}
                      busy={busyId === item.id}
                      onDecide={(userId, decision) =>
                        void run(item.id, `/organizer/tournaments/${item.id}/requests/${userId}`, {
                          decision,
                        })
                      }
                    />
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
