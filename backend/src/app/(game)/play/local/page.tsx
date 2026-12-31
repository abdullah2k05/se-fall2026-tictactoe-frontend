import type { Metadata } from "next";
import { BackToModes } from "@/components/game/BackToModes";
import { PageHeader } from "@/components/ui/PageHeader";
import { LocalGame } from "./LocalGame";

export const metadata: Metadata = { title: "Same Screen" };

export default function LocalPlayPage() {
  return (
    <>
      <BackToModes />
      <PageHeader
        title="Same screen"
        description="Take turns on this device. These games don't count towards levels or the leaderboard."
      />
      <LocalGame />
    </>
  );
}
