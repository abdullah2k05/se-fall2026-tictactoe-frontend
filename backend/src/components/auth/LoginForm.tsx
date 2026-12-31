"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/Button";
import { Field, Input } from "@/components/ui/Field";
import { Notice } from "@/components/ui/Notice";
import { apiFetch, ApiClientError } from "@/lib/api/client";
import { CodeStep, isCodeChallenge, type CodeChallenge } from "./CodeStep";

/**
 * Password login, followed by the emailed-code step when one is needed: for accounts that use
 * two-factor login, and for new accounts that have not entered their sign-up code yet (NFR-2).
 */
export function LoginForm() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [challenge, setChallenge] = useState<CodeChallenge | null>(null);

  /** The super admin lands in the admin panel, organizers in their tournament panel. */
  function done(result?: unknown) {
    const role = (result as { role?: string } | null | undefined)?.role;
    router.push(role === "admin" ? "/admin" : role === "organizer" ? "/organizer" : "/play");
    router.refresh();
  }

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const body = Object.fromEntries(new FormData(e.currentTarget));
    setError(null);
    setPending(true);
    try {
      const result = await apiFetch<unknown>("/auth/login", {
        method: "POST",
        body: JSON.stringify(body),
      });
      if (isCodeChallenge(result)) setChallenge(result);
      else done(result);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Something went wrong.");
    } finally {
      setPending(false);
    }
  }

  if (challenge) {
    return (
      <CodeStep
        challenge={challenge}
        onDone={done}
        onBack={() => setChallenge(null)}
        backLabel="Back to password"
      />
    );
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <Field label="Username or email">
        <Input name="identifier" autoComplete="username" required />
      </Field>
      <Field label="Password">
        <Input name="password" type="password" autoComplete="current-password" required />
      </Field>
      {error && <Notice tone="error">{error}</Notice>}
      <Button type="submit" disabled={pending} className="w-full">
        {pending ? "Please wait…" : "Log in"}
      </Button>
    </form>
  );
}
