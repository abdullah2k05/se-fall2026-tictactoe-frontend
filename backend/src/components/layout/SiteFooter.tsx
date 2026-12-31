import Link from "next/link";

export function SiteFooter() {
  return (
    <footer className="mt-auto border-t border-line">
      <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-6 text-[13px] text-muted sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <p>SE Project · Group 07 · PUCIT, University of the Punjab · Fall 2026</p>
        <nav className="flex gap-4">
          <Link href="/docs" className="hover:text-ink">
            API docs
          </Link>
          <Link href="/leaderboard" className="hover:text-ink">
            Leaderboard
          </Link>
        </nav>
      </div>
    </footer>
  );
}
