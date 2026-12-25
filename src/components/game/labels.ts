import type { BoardSize, GameMode, Session, Symbol } from '../../domain/types';

/** Who plays a symbol, in words: "You" / "AI" against the computer, "Player X" / "Player O" otherwise. */
export function playerName(session: Session, symbol: Symbol): string {
  if (session.mode === 'friend') return `Player ${symbol}`;
  return symbol === session.aiSymbol ? 'AI' : 'You';
}

export function modeLabel(mode: GameMode): string {
  return mode === 'ai' ? 'Play with AI' : 'Play with Friend';
}

export function boardSizeLabel(boardSize: BoardSize): string {
  return `${boardSize}×${boardSize}`;
}

export function isFinished(session: Session): boolean {
  return session.status === 'WON' || session.status === 'DRAW';
}
