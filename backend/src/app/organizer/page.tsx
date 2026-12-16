import type { Metadata } from "next";
import { PageHeader } from "@/components/ui/PageHeader";
import { OrganizerPanel } from "./OrganizerPanel";

export const metadata: Metadata = { title: "Organizer" };

export default function OrganizerPage() {
  return (
    <>
      <PageHeader
        title="My tournaments"
        description="Create a tournament, decide who may join and start the bracket."
      />
      <OrganizerPanel />
    </>
  );
}
