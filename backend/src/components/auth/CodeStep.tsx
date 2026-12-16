"use client";

import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/Button";
import { Field, Input } from "@/components/ui/Field";
import { Notice } from "@/components/ui/Notice";
import { apiFetch, ApiClientError } from "@/lib/api/client";

/** What POST /auth/register and POST /auth/login return when an emailed code is needed (NFR-2). */
export type CodeChallenge = { twoFactorRequired: true; challengeId: string; email: string };

export function isCodeChallenge(value: unknown): value is CodeChallenge {
  return typeof value === "object" && value !== null && "twoFactorRequired" in value;
}

/** Second step of sign-up and login: enter the 6-digit code from the email. */
export function CodeStep({
  challenge,
  onDone,
  onBack,
  backLabel,
}: {
  challenge: CodeChallenge;
  /** Receives the API answer (the logged-in user) so the caller can choose where to go. */
  onDone: (result?: unknown) => void;
  onBack: () => void;
  backLabel: string;
}) {
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const code = String(new FormData(e.currentTarget).get("code") ?? "").trim();
    setError(null);
    setPending(true);
    try {
      const result = await apiFetch<unknown>("/auth/2fa/verify", {
        method: "POST",
        body: JSON.stringify({ challengeId: challenge.challengeId, code }),
      });
      onDone(result);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Something went wrong.");
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <p className="text-[15px] text-muted">
        We sent a 6-digit code to <strong className="text-ink">{challenge.email}</strong>. It
        expires in 10 minutes. Check your spam folder if you do not see it.
      </p>
      <Field label="Code from the email">
        <Input
          name="code"
          inputMode="numeric"
          autoComplete="one-time-code"
          pattern="\d{6}"
          maxLength={6}
          required
          autoFocus
          className="h-12 text-center font-mono text-xl tracking-[0.5em]"
        />
      </Field>
      {error && <Notice tone="error">{error}</Notice>}
      <Button type="submit" disabled={pending} className="w-full">
        {pending ? "Checking…" : "Verify code"}
      </Button>
      <button
        type="button"
        className="w-full text-sm text-muted underline underline-offset-2 hover:text-ink"
        onClick={onBack}
      >
        {backLabel}
      </button>
    </form>
  );
}
