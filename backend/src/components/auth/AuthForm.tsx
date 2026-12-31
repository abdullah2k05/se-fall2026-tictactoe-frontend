"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/Button";
import { Field, Input } from "@/components/ui/Field";
import { Notice } from "@/components/ui/Notice";
import { apiFetch, ApiClientError } from "@/lib/api/client";
import { CodeStep, isCodeChallenge, type CodeChallenge } from "./CodeStep";

type FieldSpec = {
  name: string;
  label: string;
  type?: string;
  autoComplete?: string;
  hint?: string;
};

/**
 * Generic auth form that posts its fields as JSON to an API endpoint and shows API errors. When the
 * answer asks for an emailed code (sign-up, NFR-2) it shows the code step before going on.
 */
export function AuthForm({
  endpoint,
  fields,
  submitLabel,
}: {
  endpoint: string;
  fields: FieldSpec[];
  submitLabel: string;
}) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [challenge, setChallenge] = useState<CodeChallenge | null>(null);

  function done() {
    router.push("/play");
    router.refresh();
  }

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setPending(true);
    try {
      const body = Object.fromEntries(new FormData(e.currentTarget));
      const result = await apiFetch<unknown>(endpoint, {
        method: "POST",
        body: JSON.stringify(body),
      });
      if (isCodeChallenge(result)) setChallenge(result);
      else done();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Something went wrong.");
      setPending(false);
    }
  }

  if (challenge) {
    // The account exists already; logging in with the password sends a new code.
    return (
      <CodeStep
        challenge={challenge}
        onDone={done}
        onBack={() => router.push("/login")}
        backLabel="No code? Log in with your password to get a new one"
      />
    );
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      {fields.map((f) => (
        <Field key={f.name} label={f.label} hint={f.hint}>
          <Input name={f.name} type={f.type ?? "text"} autoComplete={f.autoComplete} required />
        </Field>
      ))}
      {error && <Notice tone="error">{error}</Notice>}
      <Button type="submit" disabled={pending} className="w-full">
        {pending ? "Please wait…" : submitLabel}
      </Button>
    </form>
  );
}
