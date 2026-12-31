import type { ReactNode } from "react";

/** Title and one-line explanation at the top of each sign-in screen. */
export function AuthHeading({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="mb-6 space-y-1.5">
      <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
      {children && <p className="text-[15px] text-muted">{children}</p>}
    </div>
  );
}
