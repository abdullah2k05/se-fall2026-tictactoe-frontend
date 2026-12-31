const OFFENSIVE_WORDS = [
  "motherfucker",
  "madarchod",
  "bhenchod",
  "asshole",
  "chutiya",
  "harami",
  "gandu",
  "fuck",
  "shit",
  "bitch",
  "bastard",
];

const offensiveWordPattern = new RegExp(`\\b(?:${OFFENSIVE_WORDS.join("|")})\\b`, "gi");

/** Masks a small English and Urdu-in-Latin word list without matching inside other words. */
export function filterOffensiveWords(text: string): string {
  return text.replace(offensiveWordPattern, (word) => "*".repeat(word.length));
}
