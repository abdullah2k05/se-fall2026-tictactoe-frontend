import type { Metadata } from "next";
import { BackToModes } from "@/components/game/BackToModes";
import { PageHeader } from "@/components/ui/PageHeader";
import { AiGameSetup } from "./AiGameSetup";

export const metadata: Metadata = { title: "Vs Computer" };

export default function AiPlayPage() {
  return (
    <>
      <BackToModes />
      <PageHeader title="Play vs computer" description="Pick a difficulty and who plays first." />
      <AiGameSetup />
    </>
  );
}
