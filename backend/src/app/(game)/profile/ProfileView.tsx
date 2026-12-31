"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Notice } from "@/components/ui/Notice";
import { apiFetch, ApiClientError } from "@/lib/api/client";
import { WINS_PER_LEVEL } from "@/lib/game/level";
import { winRatePercent } from "@/lib/stats/rate";
import type { TournamentTitle } from "@/lib/tournaments/titles";
import type { PublicUser } from "@/lib/users/public";
import { GameHistory } from "./GameHistory";
import { TwoFactorSetting } from "./TwoFactorSetting";

type LoadState =
  | { status: "loading" }
  | { status: "ready"; user: PublicUser }
  | { status: "error"; code: string; message: string };

/** Tournaments the player won (REQ-TOUR-9). */
function Titles() {
  const [titles, setTitles] = useState<TournamentTitle[] | null>(null);

  useEffect(() => {
    let active = true;
    apiFetch<TournamentTitle[]>("/users/me/titles")
      .then((result) => active && setTitles(result))
      .catch(() => active && setTitles([]));
    return () => {
      active = false;
    };
  }, []);

  if (!titles || titles.length === 0) return null;
  return (
    <section className="border-t border-line pt-5">
      <h2 className="mb-3 text-base font-semibold">Tournament wins</h2>
      <ul className="flex flex-wrap gap-2">
        {titles.map((title) => (
          <li key={title.id}>
            <Link
              href={`/tournaments/${title.id}`}
              className="inline-flex items-center gap-2 rounded-md border border-line-strong bg-surface px-3 py-1.5 text-sm hover:bg-tint"
            >
              <span className="font-medium">{title.name}</span>
              <span className="font-mono text-xs text-muted">
                {new Date(title.wonAt).toLocaleDateString()}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Level and progress to the next level from GET /users/me (REQ-LEVEL-1, REQ-LEVEL-3). */
export function ProfileView() {
  const [state, setState] = useState<LoadState>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    apiFetch<PublicUser>("/users/me")
      .then((user) => active && setState({ status: "ready", user }))
      .catch((err) => {
        if (!active) return;
        setState(
          err instanceof ApiClientError
            ? { status: "error", code: err.code, message: err.message }
            : { status: "error", code: "INTERNAL_ERROR", message: "Could not load your profile." },
        );
      });
    return () => {
      active = false;
    };
  }, [attempt]);

  function retry() {
    setState({ status: "loading" });
    setAttempt((n) => n + 1);
  }

  if (state.status === "loading") {
    return (
      <p role="status" className="text-muted">
        Loading your profile…
      </p>
    );
  }

  if (state.status === "error") {
    return (
      <Notice tone={state.code === "UNAUTHORIZED" ? "info" : "error"}>
        {state.code === "UNAUTHORIZED" ? (
          <>
            Log in or play as a guest to see your profile.{" "}
            <Link href="/login" className="font-medium underline underline-offset-2">
              Go to login
            </Link>
          </>
        ) : (
          <>
            {state.message}{" "}
            <button type="button" onClick={retry} className="font-medium underline">
              Try again
            </button>
          </>
        )}
      </Notice>
    );
  }

  const { user } = state;
  const progress = WINS_PER_LEVEL - user.winsToNextLevel;
  const played = user.stats.wins + user.stats.losses + user.stats.draws;

  return (
    <div className="space-y-8">
      <section className="grid gap-6 md:grid-cols-[1fr_1.2fr] md:items-end">
        <div className="min-w-0">
          <p className="text-sm text-muted">{user.isGuest ? "Guest" : "Player"}</p>
          <h1 className="truncate text-3xl font-semibold tracking-tight sm:text-4xl">
            {user.displayName}
          </h1>
        </div>
        <div className="space-y-2">
          <div className="flex items-baseline justify-between gap-3">
            <p className="text-lg font-semibold">Level {user.level}</p>
            <p className="font-mono text-sm text-muted">
              {progress}/{WINS_PER_LEVEL} wins
            </p>
          </div>
          <div
            className="h-2 w-full overflow-hidden rounded-full bg-line"
            role="progressbar"
            aria-label="Progress to the next level"
            aria-valuemin={0}
            aria-valuemax={WINS_PER_LEVEL}
            aria-valuenow={progress}
          >
            <div
              className="h-full rounded-full bg-ink"
              style={{ width: `${(progress / WINS_PER_LEVEL) * 100}%` }}
            />
          </div>
          <p className="text-sm text-muted">
            {user.winsToNextLevel} more {user.winsToNextLevel === 1 ? "win" : "wins"} to level{" "}
            {user.level + 1}
          </p>
        </div>
      </section>

      {user.isGuest && (
        <Notice tone="info">
          Guest games are not counted.{" "}
          <Link href="/register" className="font-medium underline underline-offset-2">
            Create an account
          </Link>{" "}
          to keep your wins and earn levels.
        </Notice>
      )}

      <dl className="grid grid-cols-2 border-y border-line sm:grid-cols-4">
        {(
          [
            ["Played", played],
            ["Wins", user.stats.wins],
            ["Losses", user.stats.losses],
            ["Win rate", `${winRatePercent(user.stats)}%`],
          ] as const
        ).map(([label, value], index) => (
          <div
            key={label}
            className={`py-4 ${index % 2 === 1 ? "border-l border-line pl-4" : ""} ${
              index === 2 ? "border-t border-line sm:border-t-0 sm:border-l sm:pl-4" : ""
            } ${index === 3 ? "border-t border-line sm:border-t-0" : ""}`}
          >
            <dt className="text-sm text-muted">{label}</dt>
            <dd className="mt-1 font-mono text-2xl font-semibold tabular-nums sm:text-3xl">
              {value}
            </dd>
          </div>
        ))}
      </dl>

      {!user.isGuest && <Titles />}

      <GameHistory />

      {!user.isGuest && <TwoFactorSetting initial={user.twoFactorEnabled} />}
    </div>
  );
}
