import type { Metadata } from "next";
import Link from "next/link";
import { GuestButton } from "@/components/auth/GuestButton";
import { Mark } from "@/components/game/Mark";
import { PageHeader } from "@/components/ui/PageHeader";

export const metadata: Metadata = { title: "Play" };

const modes = [
  {
    href: "/play/online",
    title: "Online",
    body: "Quick match with a random opponent, or invite a friend with a game code.",
    marks: ["X", "O"] as const,
  },
  {
    href: "/play/ai",
    title: "Against the computer",
    body: "Choose easy, medium or hard, and whether you go first.",
    marks: ["X"] as const,
  },
  {
    href: "/play/local",
    title: "Same screen",
    body: "Two players take turns on this device. Not counted towards levels.",
    marks: ["O"] as const,
  },
];

export default function PlayPage() {
  return (
    <>
      <PageHeader
        title="Choose a game"
        description="Online and computer games need an account or a guest session."
        actions={<GuestButton />}
      />
      <ul className="border-t border-line">
        {modes.map((mode) => (
          <li key={mode.href} className="border-b border-line">
            <Link href={mode.href} className="group flex items-center gap-4 py-5 sm:gap-6 sm:py-6">
              <span
                className="flex w-12 shrink-0 justify-center gap-0.5 sm:w-16"
                aria-hidden="true"
              >
                {mode.marks.map((mark) => (
                  <Mark key={mark} mark={mark} animate={false} className="size-6 sm:size-7" />
                ))}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-lg font-semibold">{mode.title}</span>
                <span className="mt-0.5 block text-[15px] text-muted">{mode.body}</span>
              </span>
              <span
                aria-hidden="true"
                className="text-xl text-muted transition-transform group-hover:translate-x-1 group-hover:text-ink"
              >
                →
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
