"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const links = [
  { href: "/admin", label: "Overview" },
  { href: "/admin/reports", label: "Reports" },
  { href: "/admin/users", label: "Users" },
  { href: "/admin/games", label: "Games" },
  { href: "/organizer", label: "Tournaments" },
];

/** Tabs on phones, a side list on wide screens. */
export function AdminNav() {
  const pathname = usePathname();
  return (
    <nav
      aria-label="Admin"
      className="-mx-4 flex gap-1 overflow-x-auto border-b border-line px-4 md:mx-0 md:flex-col md:border-0 md:px-0"
    >
      {links.map((link) => {
        const active =
          link.href === "/admin" ? pathname === "/admin" : pathname.startsWith(link.href);
        return (
          <Link
            key={link.href}
            href={link.href}
            aria-current={active ? "page" : undefined}
            className="shrink-0 border-b-2 border-transparent px-2 py-2.5 text-sm text-muted hover:text-ink aria-[current=page]:border-ink aria-[current=page]:text-ink md:rounded-md md:border-0 md:px-3 md:py-2 md:aria-[current=page]:bg-tint"
          >
            {link.label}
          </Link>
        );
      })}
    </nav>
  );
}
