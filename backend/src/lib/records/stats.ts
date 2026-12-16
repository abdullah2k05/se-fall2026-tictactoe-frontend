import type { GameRecordJson } from "@/lib/records/schema";

export type SymbolStats = {
  played: number;
  wins: number;
  losses: number;
  draws: number;
  winRate: number;
};

export type RecordStats = SymbolStats & {
  bySymbol: Record<"X" | "O", SymbolStats>;
};

function summarize(records: readonly GameRecordJson[], symbol: "X" | "O"): SymbolStats {
  const played = records.length;
  let wins = 0;
  let losses = 0;
  let draws = 0;
  for (const record of records) {
    if (record.winner === null) draws += 1;
    else if (record.winner === symbol) wins += 1;
    else losses += 1;
  }
  return {
    played,
    wins,
    losses,
    draws,
    winRate: played === 0 ? 0 : Math.round((wins / played) * 1000) / 10,
  };
}

export function computeRecordStats(records: readonly GameRecordJson[]): RecordStats {
  const wins = records.filter((record) => record.winner !== null && record.winner === record.humanSymbol).length;
  const losses = records.filter((record) => record.winner !== null && record.winner !== record.humanSymbol).length;
  const draws = records.filter((record) => record.winner === null).length;
  const played = records.length;
  return {
    played,
    wins,
    losses,
    draws,
    winRate: played === 0 ? 0 : Math.round((wins / played) * 1000) / 10,
    bySymbol: {
      X: summarize(records, "X"),
      O: summarize(records, "O"),
    },
  };
}
