"use client";

import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/Button";
import { Field, Input } from "@/components/ui/Field";
import { apiFetch, ApiClientError } from "@/lib/api/client";

/** Profile switch for two-factor login; confirming with the password is required (NFR-2). */
export function TwoFactorSetting({ initial }: { initial: boolean }) {
  const [enabled, setEnabled] = useState(initial);
  const [asking, setAsking] = useState(false);
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState<{ kind: "ok" | "error"; text: string } | null>(null);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const password = String(new FormData(e.currentTarget).get("password") ?? "");
    setPending(true);
    setMessage(null);
    try {
      const result = await apiFetch<{ twoFactorEnabled: boolean }>("/auth/2fa", {
        method: "POST",
        body: JSON.stringify({ enabled: !enabled, password }),
      });
      setEnabled(result.twoFactorEnabled);
      setAsking(false);
      setMessage({
        kind: "ok",
        text: result.twoFactorEnabled
          ? "Two-factor login is on. Next time you log in we will email you a code."
          : "Two-factor login is off.",
      });
    } catch (err) {
      setMessage({
        kind: "error",
        text: err instanceof ApiClientError ? err.message : "Could not change the setting.",
      });
    } finally {
      setPending(false);
    }
  }

  return (
    <section className="space-y-4 border-t border-line pt-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="max-w-prose">
          <h2 className="text-base font-semibold">
            Two-factor login{" "}
            <span className={`ml-1 text-sm font-normal ${enabled ? "text-ok" : "text-muted"}`}>
              {enabled ? "on" : "off"}
            </span>
          </h2>
          <p className="mt-1 text-[15px] text-muted">
            {enabled
              ? "After your password we email you a 6-digit code."
              : "Add an emailed code to your password for extra safety."}
          </p>
        </div>
        {!asking && (
          <Button type="button" size="sm" variant="secondary" onClick={() => setAsking(true)}>
            {enabled ? "Turn off" : "Turn on"}
          </Button>
        )}
      </div>
      {asking && (
        <form onSubmit={onSubmit} className="flex flex-col gap-2 sm:flex-row sm:items-end">
          <Field label="Confirm with your password" className="flex-1 sm:max-w-xs">
            <Input
              name="password"
              type="password"
              autoComplete="current-password"
              required
              autoFocus
            />
          </Field>
          <div className="flex gap-2">
            <Button type="submit" disabled={pending}>
              {pending ? "Saving…" : "Confirm"}
            </Button>
            <Button type="button" variant="ghost" onClick={() => setAsking(false)}>
              Cancel
            </Button>
          </div>
        </form>
      )}
      {message && (
        <p
          role={message.kind === "error" ? "alert" : "status"}
          className={`text-sm ${message.kind === "error" ? "text-bad" : "text-ok"}`}
        >
          {message.text}
        </p>
      )}
    </section>
  );
}
