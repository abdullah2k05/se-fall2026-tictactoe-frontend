import type { Metadata } from "next";
import { PageHeader } from "@/components/ui/PageHeader";
import { ReportsPanel } from "./ReportsPanel";

export const metadata: Metadata = { title: "Reports · Admin" };

export default function AdminReportsPage() {
  return (
    <>
      <PageHeader
        title="Chat reports"
        description="Messages players reported. Dismiss a report, or turn off the sender's chat or ban them."
      />
      <ReportsPanel />
    </>
  );
}
