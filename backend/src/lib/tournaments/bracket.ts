/**
 * Pure knockout-bracket logic (REQ-TOUR-4, REQ-TOUR-5, REQ-TOUR-6). No database access here.
 *
 * A bracket is a flat list of matches. Round 1 has `size / 2` matches, where `size` is the next
 * power of two at or above the number of players; every later round has half as many matches as
 * the one before, and the last round has one match (the final).
 */
export type BracketMatch = {
  round: number; // 1-based
  index: number; // 0-based position inside the round
  a: string | null; // player ids
  b: string | null;
  winner: string | null;
  gameId: string | null; // set when the tournament game for this match is created
  bye: boolean; // true when one slot is empty and the other player advances automatically
};

export type AdvanceResult = { matches: BracketMatch[]; champion: string | null };

export const MIN_PLAYERS = 2;

/** Smallest power of two that is at least `count`. */
export function bracketSize(count: number): number {
  let size = 1;
  while (size < count) size *= 2;
  return size;
}

export function roundCount(playerCount: number): number {
  return Math.log2(bracketSize(playerCount));
}

/** Standard seeding order, e.g. 8 -> [1,8,4,5,2,7,3,6]: top seeds meet the weakest ones first. */
function seedOrder(size: number): number[] {
  let order = [1];
  while (order.length < size) {
    const total = order.length * 2;
    order = order.flatMap((seed) => [seed, total + 1 - seed]);
  }
  return order;
}

export function findMatch(
  matches: BracketMatch[],
  round: number,
  index: number,
): BracketMatch | undefined {
  return matches.find((m) => m.round === round && m.index === index);
}

/**
 * Pairs the players into round 1 (the list order is the seeding) and builds the empty later rounds.
 * Missing opponents become byes and those players are moved into round 2 straight away.
 */
export function generateBracket(players: string[]): BracketMatch[] {
  if (new Set(players).size !== players.length) throw new Error("Players must be unique.");
  if (players.length < MIN_PLAYERS) {
    throw new Error(`A tournament needs at least ${MIN_PLAYERS} players.`);
  }

  const size = bracketSize(players.length);
  const rounds = Math.log2(size);
  let matches: BracketMatch[] = [];

  for (let round = 1; round <= rounds; round++) {
    for (let index = 0; index < size / 2 ** round; index++) {
      matches.push({ round, index, a: null, b: null, winner: null, gameId: null, bye: false });
    }
  }

  const seeds = seedOrder(size);
  for (const match of matches.filter((m) => m.round === 1)) {
    match.a = players[seeds[match.index * 2] - 1] ?? null;
    match.b = players[seeds[match.index * 2 + 1] - 1] ?? null;
    match.bye = match.a === null || match.b === null;
  }

  for (const match of matches.filter((m) => m.round === 1 && m.bye)) {
    matches = advanceWinner(matches, 1, match.index, (match.a ?? match.b) as string).matches;
  }
  return matches;
}

/**
 * Records the winner of a match and puts them into the next round (even match index -> slot a,
 * odd -> slot b). `champion` is set when the final has been won. Returns new objects.
 */
export function advanceWinner(
  matches: BracketMatch[],
  round: number,
  index: number,
  winner: string,
): AdvanceResult {
  const next = matches.map((m) => ({ ...m }));
  const match = findMatch(next, round, index);
  if (!match) throw new Error(`There is no match ${index} in round ${round}.`);
  if (match.winner) throw new Error("This match already has a winner.");
  if (winner !== match.a && winner !== match.b) {
    throw new Error("The winner must be one of the two players of the match.");
  }
  match.winner = winner;

  const target = findMatch(next, round + 1, Math.floor(index / 2));
  if (!target) return { matches: next, champion: winner };

  if (index % 2 === 0) target.a = winner;
  else target.b = winner;
  return { matches: next, champion: null };
}

/** Matches that have both players and no winner yet, i.e. the ones that can be played now. */
export function playableMatches(matches: BracketMatch[]): BracketMatch[] {
  return matches.filter((m) => m.a && m.b && !m.winner);
}

/** The match a player still has to play, if any. */
export function currentMatchFor(matches: BracketMatch[], playerId: string): BracketMatch | null {
  return playableMatches(matches).find((m) => m.a === playerId || m.b === playerId) ?? null;
}
