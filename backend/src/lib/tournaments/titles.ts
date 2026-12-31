import { Types, isValidObjectId } from "mongoose";
import { connectToDatabase } from "@/lib/db/mongodb";
import { Tournament } from "@/models/Tournament";

/** A tournament the player won, shown on their profile (REQ-TOUR-9). */
export type TournamentTitle = { id: string; name: string; wonAt: string };

type TitleSource = { _id: unknown; name: string; updatedAt?: Date | null; createdAt?: Date | null };

export function toTitle(doc: TitleSource): TournamentTitle {
  return {
    id: String(doc._id),
    name: doc.name,
    wonAt: new Date(doc.updatedAt ?? doc.createdAt ?? 0).toISOString(),
  };
}

/** Finished tournaments whose champion is `userId`, newest first. */
export async function listTournamentTitles(userId: string): Promise<TournamentTitle[]> {
  if (!isValidObjectId(userId)) return [];
  await connectToDatabase();
  const docs = await Tournament.find({ champion: new Types.ObjectId(userId), status: "finished" })
    .select("name updatedAt createdAt")
    .sort({ updatedAt: -1 })
    .limit(50)
    .lean<TitleSource[]>();
  return docs.map(toTitle);
}
