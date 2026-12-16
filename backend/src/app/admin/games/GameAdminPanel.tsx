"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Notice, Tag } from "@/components/ui/Notice";
import { apiFetch, ApiClientError } from "@/lib/api/client";
import type { AdminGame } from "@/lib/games/admin";

function idle(minutes: number): string {
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes} min`;
  return `${Math.floor(minutes / 60)} h ${minutes % 60} min`;
}

export function GameAdminPanel() {
  const [games, setGames] = useState<AdminGame[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [ending, setEnding] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setGames(await apiFetch<AdminGame[]>("/admin/games"));
      setError(null);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Could not load games.");
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => void load(), 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  async function end(id: string) {
    if (!window.confirm("End this game? Nobody gets a win or a loss.")) return;
    setEnding(id);
    setError(null);
    try {
      await apiFetch(`/admin/games/${encodeURIComponent(id)}/end`, { method: "POST" });
      await load();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Could not end the game.");
    } finally {
      setEnding(null);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm text-muted">
          {games === null
            ? "Loading games…"
            : `${games.length} open ${games.length === 1 ? "game" : "games"}`}
        </p>
        <Button type="button" size="sm" variant="secondary" onClick={() => void load()}>
          Refresh
        </Button>
      </div>

      {error && <Notice tone="error">{error}</Notice>}

      {games && games.length === 0 && <p className="text-muted">No open games.</p>}

      {games && games.length > 0 && (
        <ul className="divide-y divide-line border-y border-line">
          {games.map((g) => (
            <li key={g.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
              <div className="min-w-0 space-y-0.5">
                <p className="flex flex-wrap items-center gap-2">
                  <Link
                    href={`/game/${g.id}`}
                    className="font-mono font-medium underline-offset-2 hover:underline"
                  >
                    {g.code ?? g.id.slice(-6)}
                  </Link>
                  <span className="text-[13px] text-muted">
                    {g.mode === "ai" ? "computer" : "online"}
                  </span>
                  {g.stuck ? <Tag tone="bad">stuck</Tag> : <Tag>{g.status.replace("_", " ")}</Tag>}
                </p>
                <p className="truncate text-[13px] text-muted">
                  {g.players.X ?? "—"} vs {g.players.O ?? "—"} · {g.moves} moves · idle{" "}
                  {idle(g.idleMinutes)}
                </p>
              </div>
              <Button
                type="button"
                size="sm"
                variant="danger"
                disabled={ending === g.id}
                onClick={() => void end(g.id)}
              >
                {ending === g.id ? "Ending…" : "End game"}
              </Button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
