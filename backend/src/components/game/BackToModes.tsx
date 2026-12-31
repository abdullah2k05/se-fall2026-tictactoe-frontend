import Link from "next/link";

/** Top-left link back to the game picker, shown on every game screen. */
export function BackToModes({
  href = "/play",
  label = "All games",
}: {
  href?: string;
  label?: string;
}) {
  return (
    <Link
      href={href}
      className="mb-4 inline-flex items-center gap-1.5 text-sm text-muted transition-colors hover:text-ink"
    >
      <span aria-hidden="true">←</span> {label}
    </Link>
  );
}
