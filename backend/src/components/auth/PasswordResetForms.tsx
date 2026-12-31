"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/Button";
import { Field, Input } from "@/components/ui/Field";
import { Notice } from "@/components/ui/Notice";
import { apiFetch, ApiClientError } from "@/lib/api/client";

function ErrorText({ text }: { text: string | null }) {
  if (!text) return null;
  return <Notice tone="error">{text}</Notice>;
}

function messageOf(err: unknown): string {
  return err instanceof ApiClientError ? err.message : "Something went wrong. Please try again.";
}

/** Step 1: ask for a reset link (REQ-ACC-5). */
export function ForgotPasswordForm() {
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const email = String(new FormData(e.currentTarget).get("email") ?? "");
    setPending(true);
    setError(null);
    try {
      await apiFetch("/auth/password/forgot", { method: "POST", body: JSON.stringify({ email }) });
      setSent(true);
    } catch (err) {
      setError(messageOf(err));
    } finally {
      setPending(false);
    }
  }

  if (sent) {
    return (
      <Notice tone="success">
        If an account uses that email, a reset link is on its way. It works once and expires in 30
        minutes. Check your spam folder too.
      </Notice>
    );
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <Field label="Email of your account">
        <Input name="email" type="email" autoComplete="email" required />
      </Field>
      <ErrorText text={error} />
      <Button type="submit" disabled={pending} className="w-full">
        {pending ? "Sending…" : "Send reset link"}
      </Button>
    </form>
  );
}

/** Step 2: choose a new password with the token from the link. */
export function ResetPasswordForm() {
  const token = useSearchParams().get("token") ?? "";
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const password = String(data.get("password") ?? "");
    if (password !== String(data.get("confirm") ?? "")) {
      setError("The two passwords are not the same.");
      return;
    }
    setPending(true);
    setError(null);
    try {
      await apiFetch("/auth/password/reset", {
        method: "POST",
        body: JSON.stringify({ token, password }),
      });
      setDone(true);
    } catch (err) {
      setError(messageOf(err));
    } finally {
      setPending(false);
    }
  }

  if (!token) {
    return (
      <p role="alert" className="text-[15px] text-muted">
        This page needs the link from the reset email.{" "}
        <Link href="/forgot-password" className="underline">
          Ask for a new link
        </Link>
        .
      </p>
    );
  }

  if (done) {
    return (
      <Notice tone="success">
        Your password has been changed.{" "}
        <Link href="/login" className="font-medium underline">
          Log in
        </Link>{" "}
        with the new password.
      </Notice>
    );
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <Field label="New password" hint="At least 8 characters">
        <Input name="password" type="password" minLength={8} autoComplete="new-password" required />
      </Field>
      <Field label="Type it again">
        <Input name="confirm" type="password" minLength={8} autoComplete="new-password" required />
      </Field>
      <ErrorText text={error} />
      <Button type="submit" disabled={pending} className="w-full">
        {pending ? "Saving…" : "Set new password"}
      </Button>
    </form>
  );
}
