"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Notice, Tag } from "@/components/ui/Notice";
import { apiFetch, ApiClientError } from "@/lib/api/client";
import type { AdminReport, ReportAction, ReportStatus } from "@/lib/chat/reports";

const TABS: { status: ReportStatus; label: string }[] = [
  { status: "open", label: "Open" },
  { status: "actioned", label: "Acted on" },
  { status: "dismissed", label: "Dismissed" },
];

const CONFIRM: Record<ReportAction, string | null> = {
  dismiss: null,
  mute: "Turn off chat for this player? Their open reports are closed too.",
  ban: "Ban this player? They are logged out and cannot play. Their open reports are closed too.",
};

/** Reported chat messages and what to do about them (REQ-ADMIN-3). */
export function ReportsPanel() {
  const [status, setStatus] = useState<ReportStatus>("open");
  const [reports, setReports] = useState<AdminReport[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setReports(await apiFetch<AdminReport[]>(`/admin/reports?status=${status}`));
      setError(null);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Could not load reports.");
    }
  }, [status]);

  useEffect(() => {
    const timer = window.setTimeout(() => void load(), 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  async function resolve(id: string, action: ReportAction) {
    const confirmText = CONFIRM[action];
    if (confirmText && !window.confirm(confirmText)) return;
    setBusy(id);
    setError(null);
    try {
      await apiFetch(`/admin/reports/${encodeURIComponent(id)}`, {
        method: "POST",
        body: JSON.stringify({ action }),
      });
      await load();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Could not update the report.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="space-y-4">
      <div role="tablist" aria-label="Report status" className="flex gap-1 border-b border-line">
        {TABS.map((tab) => (
          <button
            key={tab.status}
            type="button"
            role="tab"
            aria-selected={status === tab.status}
            onClick={() => {
              setReports(null);
              setStatus(tab.status);
            }}
            className="-mb-px border-b-2 border-transparent px-2 py-2 text-sm text-muted hover:text-ink aria-selected:border-ink aria-selected:text-ink"
          >
            {tab.label}
          </button>
        ))}
      </div>

      {error && <Notice tone="error">{error}</Notice>}
      {reports === null && !error && <p className="text-muted">Loading reports…</p>}
      {reports && reports.length === 0 && (
        <p className="text-muted">
          {status === "open" ? "Nothing to review. Reported messages show up here." : "None yet."}
        </p>
      )}

      {reports && reports.length > 0 && (
        <ul className="divide-y divide-line border-b border-line">
          {reports.map((report) => (
            <li key={report.id} className="space-y-3 py-4">
              <blockquote className="border-l-2 border-line-strong pl-3 text-[15px] break-words">
                “{report.text}”
              </blockquote>
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-muted">
                <span>
                  from <span className="font-medium text-ink">{report.sender.username}</span>
                </span>
                {report.sender.openReports > 1 && status === "open" && (
                  <Tag tone="warn">{report.sender.openReports} open reports</Tag>
                )}
                {report.sender.chatMuted && <Tag tone="warn">chat off</Tag>}
                {report.sender.status !== "active" && <Tag tone="bad">{report.sender.status}</Tag>}
                <span>· reported by {report.reporter.username}</span>
                <span>· {new Date(report.createdAt).toLocaleString()}</span>
                <span>
                  ·{" "}
                  <Link
                    href={`/game/${report.gameId}`}
                    className="underline underline-offset-2 hover:text-ink"
                  >
                    game {report.gameCode ?? report.gameId.slice(-6)}
                  </Link>
                </span>
              </div>
              {report.reason && <p className="text-[13px]">Reason: {report.reason}</p>}
              {status === "open" ? (
                <div className="flex flex-wrap gap-1.5">
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    disabled={busy === report.id}
                    onClick={() => void resolve(report.id, "dismiss")}
                  >
                    Dismiss
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    disabled={busy === report.id || report.sender.chatMuted}
                    onClick={() => void resolve(report.id, "mute")}
                  >
                    Turn off their chat
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="danger"
                    disabled={busy === report.id}
                    onClick={() => void resolve(report.id, "ban")}
                  >
                    Ban player
                  </Button>
                </div>
              ) : (
                report.action && (
                  <p className="text-[13px] text-muted">
                    Outcome:{" "}
                    {report.action === "dismiss"
                      ? "dismissed"
                      : report.action === "mute"
                        ? "chat turned off"
                        : "banned"}
                  </p>
                )
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
