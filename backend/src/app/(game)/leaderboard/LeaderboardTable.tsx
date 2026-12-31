"use client";

import { useEffect, useState } from "react";
import { Notice } from "@/components/ui/Notice";
import { apiFetch, ApiClientError } from "@/lib/api/client";
import type { Leaderboard, LeaderboardRow } from "@/lib/stats/leaderboard";

const cell = "py-3 pr-3 tabular-nums";

function Row({ row, isMe }: { row: LeaderboardRow; isMe: boolean }) {
  return (
    <tr
      className={`border-t border-line ${isMe ? "bg-surface font-medium" : ""}`}
      aria-current={isMe ? "true" : undefined}
    >
      <td className={`${cell} w-12 pl-1 font-mono text-muted`}>{row.rank}</td>
      <td className="max-w-0 py-3 pr-3">
        <span className="block truncate">
          {row.name}
          {isMe && <span className="ml-1.5 text-xs font-normal text-muted">you</span>}
        </span>
        <span className="block font-mono text-xs text-muted sm:hidden">level {row.level}</span>
      </td>
      <td className={`${cell} hidden font-mono sm:table-cell`}>{row.level}</td>
      <td className={`${cell} text-right font-mono`}>{row.wins}</td>
      <td className={`${cell} hidden text-right font-mono text-muted sm:table-cell`}>
        {row.losses}
      </td>
      <td className={`${cell} hidden text-right font-mono text-muted sm:table-cell`}>
        {row.draws}
      </td>
      <td className={`${cell} pr-1 text-right font-mono`}>{Math.round(row.winRate * 100)}%</td>
    </tr>
  );
}

/** Top players with my own row highlighted (REQ-STATS-4, 6, 7). */
export function LeaderboardTable() {
  const [data, setData] = useState<Leaderboard | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    apiFetch<Leaderboard>("/leaderboard?limit=20")
      .then((result) => active && setData(result))
      .catch((err) => {
        if (active) {
          setError(err instanceof ApiClientError ? err.message : "Could not load the leaderboard.");
        }
      });
    return () => {
      active = false;
    };
  }, []);

  if (error) return <Notice tone="error">{error}</Notice>;
  if (!data) {
    return (
      <p role="status" className="text-muted">
        Loading leaderboard…
      </p>
    );
  }
  if (data.players.length === 0) {
    return <p className="text-muted">No players yet. Win a game to be the first on the board.</p>;
  }

  const meId = data.me?.id ?? null;
  const meInTop = meId !== null && data.players.some((row) => row.id === meId);
  const head = "pb-2 pr-3 text-xs font-medium text-muted";

  return (
    <div className="space-y-3">
      {data.resetAt && (
        <p className="text-sm text-muted">
          Season started {new Date(data.resetAt).toLocaleDateString()}. Levels count every win ever.
        </p>
      )}
      <table className="w-full table-fixed text-left text-[15px] sm:table-auto">
        <thead>
          <tr>
            <th className={`${head} w-12 pl-1`}>#</th>
            <th className={head}>Player</th>
            <th className={`${head} hidden sm:table-cell`}>Level</th>
            <th className={`${head} w-14 text-right sm:w-auto`}>Wins</th>
            <th className={`${head} hidden text-right sm:table-cell`}>Losses</th>
            <th className={`${head} hidden text-right sm:table-cell`}>Draws</th>
            <th className={`${head} w-16 pr-1 text-right sm:w-auto`}>Win rate</th>
          </tr>
        </thead>
        <tbody>
          {data.players.map((row) => (
            <Row key={row.id} row={row} isMe={row.id === meId} />
          ))}
          {data.me && !meInTop && (
            <>
              <tr aria-hidden="true" className="border-t border-line">
                <td colSpan={7} className="py-1 text-center text-muted">
                  ⋯
                </td>
              </tr>
              <Row row={data.me} isMe />
            </>
          )}
        </tbody>
      </table>
    </div>
  );
}
