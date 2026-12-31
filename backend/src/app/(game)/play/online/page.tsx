import type { Metadata } from "next";
import { BackToModes } from "@/components/game/BackToModes";
import { PageHeader } from "@/components/ui/PageHeader";
import { OnlinePlayActions } from "@/components/game/OnlinePlayActions";

export const metadata: Metadata = { title: "Online" };

export default function OnlinePlayPage() {
  return (
    <>
      <BackToModes />
      <PageHeader
        title="Play online"
        description="Games against people count towards your level and the leaderboard."
      />
      <OnlinePlayActions />
    </>
  );
}
