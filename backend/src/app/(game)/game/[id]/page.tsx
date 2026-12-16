import { GameScreen } from "@/components/game/GameScreen";

/** The route stays on the server; the live game controls run in GameScreen. */
export default async function GamePage({ params }: PageProps<"/game/[id]">) {
  const { id } = await params;
  return <GameScreen id={id} />;
}
