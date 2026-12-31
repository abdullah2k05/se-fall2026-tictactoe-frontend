import Link from "next/link";
import { Board } from "@/components/game/Board";
import { ButtonLink } from "@/components/ui/Button";
import type { Board as BoardState } from "@/lib/game/engine";

/** A finished game for the front page: X wins on the diagonal. */
const SAMPLE: BoardState = ["X", "O", null, "O", "X", null, null, null, "X"];

const modes = [
  {
    href: "/play/online",
    title: "Online",
    body: "Quick match with a stranger, or send a friend a six-letter code.",
  },
  {
    href: "/play/ai",
    title: "Against the computer",
    body: "Easy, medium or hard. Hard never loses — a draw is a good result.",
  },
  {
    href: "/play/local",
    title: "Same screen",
    body: "Two players, one device. Pass it back and forth and keep score.",
  },
];

export default function Home() {
  return (
    <div className="space-y-14 sm:space-y-20">
      <section className="grid items-center gap-10 pt-2 md:grid-cols-[1.1fr_1fr] md:gap-16 md:pt-8">
        <div className="space-y-6">
          <h1 className="text-4xl leading-[1.05] font-semibold tracking-tight text-balance sm:text-6xl">
            Three in a row.
            <br />
            <span className="text-muted">That&apos;s the whole game.</span>
          </h1>
          <p className="max-w-md text-[17px] leading-relaxed text-muted">
            Play a friend, a stranger or the computer. No account needed to start; sign up to keep
            your wins, level up and enter tournaments.
          </p>
          <div className="flex flex-col gap-2 sm:flex-row">
            <ButtonLink href="/play" className="sm:px-6">
              Start playing
            </ButtonLink>
            <ButtonLink href="/register" variant="secondary" className="sm:px-6">
              Create an account
            </ButtonLink>
          </div>
        </div>
        <div className="mx-auto w-full max-w-[18rem] sm:max-w-[22rem]" aria-hidden="true">
          <Board board={SAMPLE} winningLine={[0, 4, 8]} disabled />
        </div>
      </section>

      <section className="grid border-t border-line md:grid-cols-3">
        {modes.map((mode, index) => (
          <Link
            key={mode.href}
            href={mode.href}
            className={`group block border-b border-line py-6 md:border-b-0 md:py-8 ${
              index > 0 ? "md:border-l md:pl-8" : ""
            } ${index < 2 ? "md:pr-8" : ""}`}
          >
            <h2 className="flex items-center justify-between font-semibold">
              {mode.title}
              <span
                aria-hidden="true"
                className="text-muted transition-transform group-hover:translate-x-1"
              >
                →
              </span>
            </h2>
            <p className="mt-2 text-[15px] leading-relaxed text-muted">{mode.body}</p>
          </Link>
        ))}
      </section>

      <section className="grid gap-6 text-[15px] sm:grid-cols-3">
        <p>
          <span className="font-semibold">Levels.</span>{" "}
          <span className="text-muted">
            One level for every 20 wins. Losing never takes one away.
          </span>
        </p>
        <p>
          <span className="font-semibold">Leaderboard.</span>{" "}
          <span className="text-muted">Ranked by wins, then win rate. Guests are not counted.</span>
        </p>
        <p>
          <span className="font-semibold">Tournaments.</span>{" "}
          <span className="text-muted">Knockout brackets that run themselves, round by round.</span>
        </p>
      </section>
    </div>
  );
}
