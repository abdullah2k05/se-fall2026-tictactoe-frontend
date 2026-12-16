import type { Metadata } from "next";
import { PageHeader } from "@/components/ui/PageHeader";
import { TournamentsPanel } from "./TournamentsPanel";

export const metadata: Metadata = { title: "Tournaments" };

export default function TournamentsPage() {
  return (
    <>
      <PageHeader
        title="Tournaments"
        description="Join an upcoming knockout tournament, or follow one that is live."
      />
      <TournamentsPanel />
    </>
  );
}
