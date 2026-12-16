import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { AuthHeading } from "@/components/auth/AuthHeading";
import { GuestButton } from "@/components/auth/GuestButton";
import { GoogleButton } from "@/components/auth/GoogleButton";
import { LoginError } from "@/components/auth/LoginError";
import { LoginForm } from "@/components/auth/LoginForm";

export const metadata: Metadata = { title: "Log in" };

export default function LoginPage() {
  return (
    <>
      <AuthHeading title="Log in">
        No account?{" "}
        <Link href="/register" className="text-ink underline underline-offset-2">
          Sign up
        </Link>
      </AuthHeading>
      <div className="space-y-5">
        <Suspense>
          <LoginError />
        </Suspense>
        <GoogleButton />
        <LoginForm />
        <p className="text-sm">
          <Link
            href="/forgot-password"
            className="text-muted underline underline-offset-2 hover:text-ink"
          >
            Forgot your password?
          </Link>
        </p>
      </div>
      <div className="mt-8 space-y-3 border-t border-line pt-6">
        <p className="text-sm text-muted">Just want a quick game? Guest games are not saved.</p>
        <GuestButton className="w-full" />
      </div>
    </>
  );
}
