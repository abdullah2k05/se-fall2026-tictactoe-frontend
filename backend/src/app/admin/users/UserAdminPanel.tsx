"use client";

import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/Button";
import { inputClass } from "@/components/ui/Field";
import { Notice, Tag } from "@/components/ui/Notice";
import { apiFetch, ApiClientError } from "@/lib/api/client";
import type { AdminUser, UserStatus } from "@/lib/users/admin";

type UserPage = {
  users: AdminUser[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
};

type Patch = { status?: UserStatus; username?: string; chatMuted?: boolean };

function statusTone(status: UserStatus) {
  return status === "active" ? "neutral" : status === "suspended" ? "warn" : "bad";
}

function UserRow({
  user,
  onPatch,
  onRole,
}: {
  user: AdminUser;
  onPatch: (id: string, patch: Patch) => void;
  onRole: (id: string, role: "player" | "organizer") => void;
}) {
  function rename() {
    const next = window.prompt(
      `New username for ${user.username} (3–20 letters, numbers or underscores):`,
      `player_${user.id.slice(-4)}`,
    );
    if (next && next.trim() && next.trim() !== user.username) {
      onPatch(user.id, { username: next.trim() });
    }
  }

  const isSuperAdmin = user.role === "admin";
  return (
    <li className="grid gap-3 py-4 md:grid-cols-[minmax(0,1fr)_auto] md:items-center">
      <div className="min-w-0">
        <p className="flex flex-wrap items-center gap-2">
          <span className="font-medium">{user.username}</span>
          <span className="font-mono text-xs text-muted">lv {user.level}</span>
          {user.isGuest && <Tag>guest</Tag>}
          {user.role !== "player" && <Tag>{isSuperAdmin ? "super admin" : user.role}</Tag>}
          {user.status !== "active" && <Tag tone={statusTone(user.status)}>{user.status}</Tag>}
          {user.chatMuted && <Tag tone="warn">chat off</Tag>}
        </p>
        <p className="truncate text-[13px] text-muted">{user.email ?? "no email"}</p>
      </div>
      {!isSuperAdmin && (
        <div className="flex flex-wrap gap-1.5 md:justify-end">
          {user.role === "player" && !user.isGuest && user.email && (
            <Button
              type="button"
              size="sm"
              variant="secondary"
              onClick={() => onRole(user.id, "organizer")}
            >
              Make organizer
            </Button>
          )}
          {user.role === "organizer" && (
            <Button
              type="button"
              size="sm"
              variant="secondary"
              onClick={() => onRole(user.id, "player")}
            >
              Remove organizer
            </Button>
          )}
          <Button type="button" size="sm" variant="ghost" onClick={rename}>
            Rename
          </Button>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            onClick={() => onPatch(user.id, { chatMuted: !user.chatMuted })}
          >
            {user.chatMuted ? "Chat on" : "Chat off"}
          </Button>
          {user.status === "active" ? (
            <>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={() => onPatch(user.id, { status: "suspended" })}
              >
                Suspend
              </Button>
              <Button
                type="button"
                size="sm"
                variant="danger"
                onClick={() => onPatch(user.id, { status: "banned" })}
              >
                Ban
              </Button>
            </>
          ) : (
            <Button
              type="button"
              size="sm"
              variant="secondary"
              onClick={() => onPatch(user.id, { status: "active" })}
            >
              Restore
            </Button>
          )}
        </div>
      )}
    </li>
  );
}

export function UserAdminPanel() {
  const searchParams = useSearchParams();
  const initialQuery = searchParams.get("q") ?? "";
  const [query, setQuery] = useState(initialQuery);
  const [search, setSearch] = useState(initialQuery);
  const [page, setPage] = useState(1);
  const [data, setData] = useState<UserPage | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const load = useCallback(async () => {
    await Promise.resolve();
    setPending(true);
    setError(null);
    try {
      const result = await apiFetch<UserPage>(
        `/admin/users?q=${encodeURIComponent(search)}&page=${page}`,
      );
      setData(result);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Could not load users.");
    } finally {
      setPending(false);
    }
  }, [search, page]);

  useEffect(() => {
    const timer = window.setTimeout(() => void load(), 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  function onSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSearch(query.trim());
    setPage(1);
  }

  async function changeRole(id: string, role: "player" | "organizer") {
    setError(null);
    try {
      await apiFetch(`/admin/users/${id}/role`, {
        method: "PATCH",
        body: JSON.stringify({ role }),
      });
      await load();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Could not change the role.");
    }
  }

  async function patchUser(id: string, patch: Patch) {
    setError(null);
    try {
      await apiFetch(`/admin/users/${id}`, { method: "PATCH", body: JSON.stringify(patch) });
      await load();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Could not update the account.");
    }
  }

  return (
    <div className="space-y-4">
      <form onSubmit={onSearch} className="flex gap-2">
        <label htmlFor="user-search" className="sr-only">
          Search users
        </label>
        <input
          id="user-search"
          name="q"
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Username or email"
          className={inputClass}
        />
        <Button type="submit" variant="secondary" disabled={pending}>
          Search
        </Button>
      </form>

      {error && <Notice tone="error">{error}</Notice>}

      <ul className={`divide-y divide-line border-y border-line ${pending ? "opacity-60" : ""}`}>
        {data?.users.map((user) => (
          <UserRow key={user.id} user={user} onPatch={patchUser} onRole={changeRole} />
        ))}
        {data?.users.length === 0 && <li className="py-4 text-muted">No users found.</li>}
        {!data && <li className="py-4 text-muted">Loading users…</li>}
      </ul>

      {data && (
        <div className="flex items-center justify-between gap-3 text-[13px] text-muted">
          <span>
            {data.total} users · page {data.page} of {data.totalPages}
          </span>
          <div className="flex gap-1">
            <Button
              type="button"
              size="sm"
              variant="ghost"
              disabled={page <= 1 || pending}
              onClick={() => setPage((p) => p - 1)}
            >
              Previous
            </Button>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              disabled={page >= data.totalPages || pending}
              onClick={() => setPage((p) => p + 1)}
            >
              Next
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
