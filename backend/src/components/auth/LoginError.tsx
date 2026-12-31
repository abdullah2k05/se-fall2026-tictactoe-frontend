"use client";

import { useSearchParams } from "next/navigation";
import { Notice } from "@/components/ui/Notice";
import { googleErrorMessage } from "@/lib/auth/google-errors";

/** Shows why a Google sign-in failed, from the `?error=` code the callback adds to /login. */
export function LoginError() {
  const message = googleErrorMessage(useSearchParams().get("error"));
  if (!message) return null;
  return <Notice tone="error">{message}</Notice>;
}
