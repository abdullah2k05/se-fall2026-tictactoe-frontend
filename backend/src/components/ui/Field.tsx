import type { ComponentProps, ReactNode } from "react";

/** Shared text input style, also used by inputs that need their own markup. */
export const inputClass =
  "h-10 w-full min-w-0 rounded-md border border-line-strong bg-surface px-3 text-[15px] text-ink placeholder:text-muted/70 focus:border-ink focus:outline-none";

export function Input({ className = "", ...props }: ComponentProps<"input">) {
  return <input className={`${inputClass} ${className}`} {...props} />;
}

/** A label above its input. */
export function Field({
  label,
  hint,
  children,
  className = "",
}: {
  label: string;
  hint?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <label className={`block space-y-1.5 ${className}`}>
      <span className="block text-sm font-medium">{label}</span>
      {children}
      {hint && <span className="block text-xs text-muted">{hint}</span>}
    </label>
  );
}
