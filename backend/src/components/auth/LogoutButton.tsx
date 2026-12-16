"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { apiFetch } from "@/lib/api/client";

/** Logs out through the API, then refreshes the server-rendered header. */
export function LogoutButton({
  size = "md",
  variant = "ghost",
}: {
  size?: "sm" | "md";
  variant?: "ghost" | "secondary";
}) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function logout() {
    setPending(true);
    setError(null);
    try {
      await apiFetch("/auth/logout", { method: "POST" });
      router.replace("/");
      router.refresh(); // re-render the header and drop cached signed-in pages
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not log out.");
      setPending(false);
    }
  }

  return (
    <>
      <Button type="button" variant={variant} size={size} onClick={logout} disabled={pending}>
        {pending ? "Logging out…" : "Log out"}
      </Button>
      {error && (
        <span role="alert" className="text-sm text-bad">
          {error}
        </span>
      )}
    </>
  );
}
