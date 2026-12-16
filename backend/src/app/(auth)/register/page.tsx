import type { Metadata } from "next";
import Link from "next/link";
import { AuthForm } from "@/components/auth/AuthForm";
import { AuthHeading } from "@/components/auth/AuthHeading";
import { GoogleButton } from "@/components/auth/GoogleButton";

export const metadata: Metadata = { title: "Sign up" };

export default function RegisterPage() {
  return (
    <>
      <AuthHeading title="Create an account">
        Already have one?{" "}
        <Link href="/login" className="text-ink underline underline-offset-2">
          Log in
        </Link>
      </AuthHeading>
      <div className="space-y-5">
        <GoogleButton />
        <AuthForm
          endpoint="/auth/register"
          submitLabel="Create account"
          fields={[
            {
              name: "username",
              label: "Username",
              autoComplete: "username",
              hint: "3–20 letters, numbers or underscores",
            },
            { name: "email", label: "Email", type: "email", autoComplete: "email" },
            {
              name: "password",
              label: "Password",
              type: "password",
              autoComplete: "new-password",
              hint: "At least 8 characters",
            },
          ]}
        />
        <p className="text-[13px] text-muted">
          We email you a 6-digit code to confirm the address before your first game.
        </p>
      </div>
    </>
  );
}
