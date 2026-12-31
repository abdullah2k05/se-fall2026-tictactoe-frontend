import type { ReactNode } from "react";

type Tone = "error" | "success" | "info" | "warn";

const tones: Record<Tone, string> = {
  error: "border-bad/35 text-bad",
  success: "border-ok/35 text-ok",
  info: "border-line-strong text-ink",
  warn: "border-warn/40 text-warn",
};

/** A one-line message with a coloured left rule. Errors are announced to screen readers. */
export function Notice({
  tone = "info",
  children,
  className = "",
}: {
  tone?: Tone;
  children: ReactNode;
  className?: string;
}) {
  return (
    <p
      role={tone === "error" ? "alert" : "status"}
      className={`border-l-2 bg-surface px-3 py-2 text-sm ${tones[tone]} ${className}`}
    >
      {children}
    </p>
  );
}

/** Small status label, e.g. "running" or "stuck". */
export function Tag({
  children,
  tone = "neutral",
}: {
  children: ReactNode;
  tone?: "neutral" | "ok" | "bad" | "warn";
}) {
  const color =
    tone === "ok"
      ? "text-ok border-ok/35"
      : tone === "bad"
        ? "text-bad border-bad/35"
        : tone === "warn"
          ? "text-warn border-warn/40"
          : "text-muted border-line-strong";
  return (
    <span
      className={`inline-flex items-center rounded border px-1.5 py-px text-xs font-medium whitespace-nowrap ${color}`}
    >
      {children}
    </span>
  );
}
