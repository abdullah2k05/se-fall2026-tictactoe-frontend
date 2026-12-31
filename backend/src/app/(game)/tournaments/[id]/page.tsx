import type { Metadata } from "next";
import { Suspense } from "react";
import { BackToModes } from "@/components/game/BackToModes";
import { TournamentDetail } from "./TournamentDetail";

export const metadata: Metadata = { title: "Tournament" };

/** The route stays on the server; the live bracket runs in TournamentDetail. */
export default function TournamentPage({ params }: PageProps<"/tournaments/[id]">) {
  return (
    <>
      <BackToModes href="/tournaments" label="All tournaments" />
      <Suspense fallback={<p className="text-muted">Loading tournament…</p>}>
        <TournamentRoute params={params} />
      </Suspense>
    </>
  );
}

/** Dynamic params are read inside Suspense so the static shell can still be prerendered. */
async function TournamentRoute({ params }: { params: PageProps<"/tournaments/[id]">["params"] }) {
  const { id } = await params;
  return <TournamentDetail id={id} />;
}
