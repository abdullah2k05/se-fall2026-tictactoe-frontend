import { sendEmail } from "@/lib/email";
import { User } from "@/models/User";

/**
 * Tournament emails. Sending is best effort: a failed email is logged and never breaks
 * registration, starting a tournament or recording a game result.
 */

/** Public address of the site, used for links inside emails. */
export function appBaseUrl(): string {
  const explicit = process.env.APP_URL?.trim();
  if (explicit) return explicit.replace(/\/+$/, "");
  const vercel = process.env.VERCEL_PROJECT_PRODUCTION_URL ?? process.env.VERCEL_URL;
  if (vercel) return `https://${vercel}`;
  return "http://localhost:3000";
}

async function safeSend(to: string | null | undefined, subject: string, text: string) {
  if (!to) return;
  try {
    await sendEmail({ to, subject, text });
  } catch (error) {
    console.error("[tournament email] not sent:", error instanceof Error ? error.message : error);
  }
}

async function emailOf(userId: string): Promise<string | null> {
  const user = await User.findById(userId).select("email isGuest").lean();
  return user && !user.isGuest ? (user.email ?? null) : null;
}

/** Tells both players that their game is ready to play. */
export async function sendMatchReadyEmails(params: {
  tournamentId: string;
  tournamentName: string;
  round: number;
  gameId: string;
  players: [string, string];
}): Promise<void> {
  const [first, second] = params.players;
  const names = new Map(
    (
      await User.find({ _id: { $in: params.players } })
        .select("username")
        .lean()
    ).map((user) => [String(user._id), user.username]),
  );
  const link = `${appBaseUrl()}/game/${params.gameId}`;
  await Promise.all(
    [
      [first, second],
      [second, first],
    ].map(async ([me, opponent]) =>
      safeSend(
        await emailOf(me),
        `Your match in ${params.tournamentName} is ready`,
        `Hi ${names.get(me) ?? "player"},\n\n` +
          `Round ${params.round} of "${params.tournamentName}" is ready. ` +
          `You play against ${names.get(opponent) ?? "your opponent"}.\n\n` +
          `Open your game: ${link}\n\n` +
          `Each move has a 60 second timer; if you do not move in time you lose the match.`,
      ),
    ),
  );
}

/** Tells the organizer that a player asked to join, with the address they can check. */
export async function sendJoinRequestEmail(params: {
  tournamentName: string;
  organizerId: string | null;
  playerId: string;
  pendingCount: number;
}): Promise<void> {
  if (!params.organizerId) return;
  const player = await User.findById(params.playerId).select("username email").lean();
  await safeSend(
    await emailOf(params.organizerId),
    `${player?.username ?? "A player"} wants to join ${params.tournamentName}`,
    `${player?.username ?? "A player"} (${player?.email ?? "no email"}) asked to join "${params.tournamentName}".
` +
      `Requests waiting for your answer: ${params.pendingCount}.

` +
      `Accept or decline: ${appBaseUrl()}/organizer`,
  );
}

/** Tells the player whether the organizer accepted the request. */
export async function sendJoinDecisionEmail(params: {
  tournamentId: string;
  tournamentName: string;
  playerId: string;
  accepted: boolean;
}): Promise<void> {
  const link = `${appBaseUrl()}/tournaments/${params.tournamentId}`;
  await safeSend(
    await emailOf(params.playerId),
    params.accepted
      ? `You are in: ${params.tournamentName}`
      : `Your request for ${params.tournamentName} was declined`,
    params.accepted
      ? `The organizer accepted your request for "${params.tournamentName}".
You will get an email when your match is ready.

${link}`
      : `The organizer declined your request to join "${params.tournamentName}".

${link}`,
  );
}
