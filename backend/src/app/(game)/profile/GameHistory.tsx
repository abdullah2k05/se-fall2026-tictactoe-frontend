"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Notice } from "@/components/ui/Notice";
import { apiFetch, ApiClientError } from "@/lib/api/client";
import type { HistoryPage } from "@/lib/stats/history";

const RESULT_STYLE = {
  win: "text-ok",
  loss: "text-bad",
  draw: "text-muted",
} as const;

/** My finished games, newest first, with paging (REQ-STATS-1, REQ-STATS-3). */
export function GameHistory() {
  const [page, setPage] = useState(1);
  const [data, setData] = useState<HistoryPage | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    apiFetch<HistoryPage>(`/users/me/games?page=${page}`)
      .then((result) => {
        if (!active) return;
        setData(result);
        setError(null);
      })
      .catch((err) => {
        if (!active) return;
        setData(null);
        setError(
          err instanceof ApiClientError && err.code === "UNAUTHORIZED"
            ? "Your session has ended. Log in again to see your games."
            : err instanceof ApiClientError
              ? err.message
              : "Could not load your games.",
        );
      })
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [page]);

  function goTo(next: number) {
    setLoading(true);
    setPage(next);
  }

  return (
    <section className="border-t border-line pt-5">
      <h2 className="mb-3 text-base font-semibold">Recent games</h2>

      {error && <Notice tone="error">{error}</Notice>}

      {!data && loading && (
        <p role="status" className="text-muted">
          Loading games…
        </p>
      )}

      {data && data.games.length === 0 && (
        <p className="text-[15px] text-muted">
          No finished games yet. Play one and it shows up here.
        </p>
      )}

      {data && data.games.length > 0 && (
        <ul className={`divide-y divide-line ${loading ? "opacity-60" : ""}`}>
          {data.games.map((game) => (
            <li key={game.id} className="flex items-center justify-between gap-3 py-3">
              <div className="min-w-0">
                <p className="truncate font-medium">vs {game.opponent}</p>
                <p className="text-[13px] text-muted">
                  {game.mode === "ai" ? "Computer" : "Online"} ·{" "}
                  {new Date(game.date).toLocaleString(undefined, {
                    dateStyle: "medium",
                    timeStyle: "short",
                  })}
                </p>
              </div>
              <span className={`text-sm font-semibold capitalize ${RESULT_STYLE[game.result]}`}>
                {game.result}
              </span>
            </li>
          ))}
        </ul>
      )}

      {data && data.totalPages > 1 && (
        <div className="mt-3 flex items-center justify-between gap-3 border-t border-line pt-3">
          <Button
            type="button"
            size="sm"
            variant="secondary"
            disabled={loading || page <= 1}
            onClick={() => goTo(page - 1)}
          >
            Newer
          </Button>
          <p className="font-mono text-xs text-muted">
            {data.page} / {data.totalPages}
          </p>
          <Button
            type="button"
            size="sm"
            variant="secondary"
            disabled={loading || page >= data.totalPages}
            onClick={() => goTo(page + 1)}
          >
            Older
          </Button>
        </div>
      )}
    </section>
  );
}
