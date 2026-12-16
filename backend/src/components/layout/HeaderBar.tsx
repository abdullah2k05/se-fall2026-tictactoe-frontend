"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { LogoutButton } from "@/components/auth/LogoutButton";
import { ButtonLink } from "@/components/ui/Button";

export type HeaderUser = {
  name: string;
  level: number;
  role: "player" | "organizer" | "admin";
  isGuest: boolean;
};

const mainLinks = [
  { href: "/play", label: "Play" },
  { href: "/leaderboard", label: "Leaderboard" },
  { href: "/tournaments", label: "Tournaments" },
  { href: "/docs", label: "API" },
];

function isActive(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(`${href}/`);
}

function Logo() {
  return (
    <Link href="/" className="flex items-center gap-2.5 font-semibold tracking-tight">
      <svg viewBox="0 0 24 24" aria-hidden="true" className="size-6" fill="none">
        <path
          d="M9 3v18M15 3v18M3 9h18M3 15h18"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
        <path
          d="M4.5 4.5l3 3M7.5 4.5l-3 3"
          className="stroke-x"
          strokeWidth="1.8"
          strokeLinecap="round"
        />
        <circle cx="18" cy="18" r="1.9" className="stroke-o" strokeWidth="1.6" />
      </svg>
      Tic Tac Toe
    </Link>
  );
}

function accountLinks(user: HeaderUser | null) {
  if (!user) return [];
  const links = [{ href: "/profile", label: "Profile" }];
  if (user.role === "organizer" || user.role === "admin") {
    links.push({ href: "/organizer", label: "Tournaments I run" });
  }
  if (user.role === "admin") links.push({ href: "/admin", label: "Admin" });
  return links;
}

/** The live header: knows the current page, so it can mark the active link. */
export function HeaderBar({ user }: { user: HeaderUser | null }) {
  return <HeaderBarView user={user} pathname={usePathname()} />;
}

/**
 * The prerendered header shown while the session loads. It must not read the URL: with Cache
 * Components a URL hook outside Suspense blocks prerendering.
 */
export function StaticHeaderBar() {
  return <HeaderBarView user={null} pathname="" />;
}

/** Top bar: inline links on wide screens, a menu panel on phones. */
function HeaderBarView({ user, pathname }: { user: HeaderUser | null; pathname: string }) {
  const [open, setOpen] = useState(false);
  const [shownPath, setShownPath] = useState(pathname);

  // Close the phone menu after navigating.
  if (shownPath !== pathname) {
    setShownPath(pathname);
    setOpen(false);
  }

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const extra = accountLinks(user);

  return (
    <header className="sticky top-0 z-30 border-b border-line bg-paper/95 backdrop-blur-sm">
      <div className="mx-auto flex h-14 max-w-6xl items-center gap-6 px-4 sm:px-6">
        <Logo />

        <nav aria-label="Main" className="hidden items-center gap-1 md:flex">
          {mainLinks.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              aria-current={isActive(pathname, link.href) ? "page" : undefined}
              className="rounded-md px-2.5 py-1.5 text-sm text-muted transition-colors hover:text-ink aria-[current=page]:text-ink aria-[current=page]:underline aria-[current=page]:decoration-2 aria-[current=page]:underline-offset-[18px]"
            >
              {link.label}
            </Link>
          ))}
        </nav>

        <div className="ml-auto hidden items-center gap-1 md:flex">
          {user ? (
            <>
              {extra
                .filter((link) => link.href !== "/profile")
                .map((link) => (
                  <ButtonLink key={link.href} href={link.href} variant="ghost" size="sm">
                    {link.label}
                  </ButtonLink>
                ))}
              <Link
                href="/profile"
                className="ml-1 flex items-center gap-2 rounded-md px-2.5 py-1.5 text-sm hover:bg-tint"
                title="Your profile"
              >
                <span className="max-w-[10rem] truncate font-medium">{user.name}</span>
                <span className="font-mono text-xs text-muted">
                  {user.isGuest ? "guest" : `Lv ${user.level}`}
                </span>
              </Link>
              <LogoutButton size="sm" />
            </>
          ) : (
            <>
              <ButtonLink href="/login" variant="ghost" size="sm">
                Log in
              </ButtonLink>
              <ButtonLink href="/register" size="sm">
                Sign up
              </ButtonLink>
            </>
          )}
        </div>

        <button
          type="button"
          className="ml-auto flex h-9 items-center gap-2 rounded-md border border-line-strong px-3 text-sm font-medium md:hidden"
          aria-expanded={open}
          aria-controls="mobile-menu"
          onClick={() => setOpen((value) => !value)}
        >
          {open ? "Close" : "Menu"}
        </button>
      </div>

      {open && (
        <div id="mobile-menu" className="border-t border-line bg-paper md:hidden">
          <nav aria-label="Main" className="mx-auto max-w-6xl px-4 py-2 sm:px-6">
            {[...mainLinks, ...extra].map((link) => (
              <Link
                key={link.href}
                href={link.href}
                aria-current={isActive(pathname, link.href) ? "page" : undefined}
                className="flex items-center justify-between border-b border-line py-3 text-[15px] last:border-0 aria-[current=page]:font-semibold"
              >
                {link.label}
                <span aria-hidden="true" className="text-muted">
                  →
                </span>
              </Link>
            ))}
          </nav>
          <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 border-t border-line px-4 py-3 sm:px-6">
            {user ? (
              <>
                <span className="min-w-0 truncate text-sm">
                  <span className="font-medium">{user.name}</span>{" "}
                  <span className="font-mono text-xs text-muted">
                    {user.isGuest ? "guest" : `Lv ${user.level}`}
                  </span>
                </span>
                <LogoutButton size="sm" variant="secondary" />
              </>
            ) : (
              <div className="grid w-full grid-cols-2 gap-2">
                <ButtonLink href="/login" variant="secondary">
                  Log in
                </ButtonLink>
                <ButtonLink href="/register">Sign up</ButtonLink>
              </div>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
