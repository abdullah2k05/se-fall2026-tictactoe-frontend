import type { Metadata } from "next";
import { PageHeader } from "@/components/ui/PageHeader";
import { LeaderboardTable } from "./LeaderboardTable";

export const metadata: Metadata = { title: "Leaderboard" };

export default function LeaderboardPage() {
  return (
    <>
      <PageHeader title="Leaderboard" description="Top players by wins, with their level." />
      <LeaderboardTable />
    </>
  );
}
