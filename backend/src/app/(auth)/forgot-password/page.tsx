import type { Metadata } from "next";
import Link from "next/link";
import { AuthHeading } from "@/components/auth/AuthHeading";
import { ForgotPasswordForm } from "@/components/auth/PasswordResetForms";

export const metadata: Metadata = { title: "Forgot password" };

export default function ForgotPasswordPage() {
  return (
    <>
      <AuthHeading title="Forgot your password?">
        We will email you a link to choose a new one.
      </AuthHeading>
      <div className="space-y-5">
        <ForgotPasswordForm />
        <p className="text-sm">
          <Link href="/login" className="text-muted underline underline-offset-2 hover:text-ink">
            Back to log in
          </Link>
        </p>
      </div>
    </>
  );
}
