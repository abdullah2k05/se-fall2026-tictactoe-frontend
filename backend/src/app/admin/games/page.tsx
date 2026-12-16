import type { Metadata } from "next";
import { PageHeader } from "@/components/ui/PageHeader";
import { GameAdminPanel } from "./GameAdminPanel";

export const metadata: Metadata = { title: "Games · Admin" };

export default function AdminGamesPage() {
  return (
    <>
      <PageHeader
        title="Games"
        description="Open games, stuck ones first. Ending a game gives no win or loss to anybody."
      />
      <GameAdminPanel />
    </>
  );
}
