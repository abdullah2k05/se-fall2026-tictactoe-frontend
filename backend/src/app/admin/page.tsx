import type { Metadata } from "next";
import { PageHeader } from "@/components/ui/PageHeader";
import { AdminOverview } from "./AdminOverview";

export const metadata: Metadata = { title: "Admin" };

export default function AdminPage() {
  return (
    <>
      <PageHeader title="Overview" description="Players, games per day and tournaments." />
      <AdminOverview />
    </>
  );
}
