"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { apiFetch, ApiClientError } from "@/lib/api/client";

/** Starts a guest session through the API, then enters the game area. */
export function GuestButton({ className = "" }: { className?: string }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function playAsGuest() {
    setError(null);
    setPending(true);
    try {
      await apiFetch("/auth/guest", { method: "POST" });
      router.push("/play");
      router.refresh();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Something went wrong.");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <Button
        type="button"
        variant="secondary"
        className={className}
        onClick={playAsGuest}
        disabled={pending}
      >
        {pending ? "Starting…" : "Play as guest"}
      </Button>
      {error && (
        <p role="alert" className="text-sm text-bad">
          {error}
        </p>
      )}
    </div>
  );
}
