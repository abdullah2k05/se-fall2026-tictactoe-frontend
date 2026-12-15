import {
  applyMoveToBoard,
  buildMove,
  createBoard,
  evaluateBoard,
  isLegalMove,
  isValidCellIndex,
} from '../domain/rules';
import {
  type GameConfig,
  type GameRecord,
  type GameStatus,
  type Session,
  type Symbol,
  DEFAULT_CONFIG,
  opponentOf,
} from '../domain/types';

export interface GameState {
  config: GameConfig;
  session: Session | null;
  aiThinking: boolean;
  aiToken: number;
  notice: string | null;
  lastCompleted: GameRecord | null;
}

export interface Meta {
  id?: string;
  now?: string;
}

export type GameAction =
  | { type: 'configure'; config: Partial<GameConfig> }
  | { type: 'start'; firstSymbol: Symbol; meta?: Meta }
  | { type: 'move'; index: number; meta?: Meta }
  | { type: 'beginAiTurn'; token: number }
  | { type: 'completeAiTurn'; index: number; token: number; meta?: Meta }
  | { type: 'restart'; firstSymbol: Symbol; meta?: Meta }
  | { type: 'cancel' }
  | { type: 'newGame' }
  | { type: 'restore'; session: Session; meta?: Meta }
  | { type: 'dismissNotice' };

export const initialGameState: GameState = {
  config: DEFAULT_CONFIG,
  session: null,
  aiThinking: false,
  aiToken: 0,
  notice: null,
  lastCompleted: null,
};

/** Generates a unique identifier, falling back when `crypto.randomUUID` is unavailable. */
export function newId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return crypto.randomUUID();
  }
  return `id-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function nowIso(meta?: Meta): string {
  return meta?.now ?? new Date().toISOString();
}

function isAiTurn(session: Session): boolean {
  return session.mode === 'ai' && session.activeSymbol === session.aiSymbol;
}

/** Creates a fresh active game session for the given configuration and starting symbol. */
export function createSession(config: GameConfig, firstSymbol: Symbol, meta?: Meta): Session {
  return {
    id: meta?.id ?? newId(),
    mode: config.mode,
    boardSize: config.boardSize,
    humanSymbol: config.humanSymbol,
    aiSymbol: config.mode === 'ai' ? opponentOf(config.humanSymbol) : null,
    board: createBoard(config.boardSize),
    activeSymbol: firstSymbol,
    status: 'ACTIVE',
    moves: [],
    winningLine: null,
    winner: null,
    version: 0,
    startedAt: nowIso(meta),
    completedAt: null,
    resultRecorded: false,
  };
}

/** Converts a completed (`WON` or `DRAW`) session into a persistable `GameRecord`. */
export function toRecord(session: Session): GameRecord {
  if (session.status !== 'WON' && session.status !== 'DRAW') {
    throw new Error('Only completed games can be recorded');
  }
  const id = `${session.id}#result`;
  return {
    id,
    idempotencyKey: id,
    boardSize: session.boardSize,
    mode: session.mode,
    result: session.status === 'WON' ? 'win' : 'draw',
    winner: session.winner,
    humanSymbol: session.humanSymbol,
    aiSymbol: session.aiSymbol,
    completedAt: session.completedAt ?? new Date().toISOString(),
    moves: session.moves.slice(),
  };
}

function withRecord(state: GameState, session: Session): GameState {
  if (session.resultRecorded || (session.status !== 'WON' && session.status !== 'DRAW')) {
    return { ...state, session };
  }
  const recorded: Session = { ...session, resultRecorded: true };
  return { ...state, session: recorded, lastCompleted: toRecord(recorded) };
}

function resetSessionState(state: GameState, session: Session | null): GameState {
  return {
    ...state,
    session,
    aiThinking: false,
    aiToken: state.aiToken + 1,
    notice: null,
    lastCompleted: null,
  };
}

function messageFor(session: Session | null, index: number): string {
  if (!session) return 'Start a game before making a move.';
  if (session.status === 'WON' || session.status === 'DRAW') return 'The game has ended. Start a new game.';
  if (session.status !== 'ACTIVE') return 'This game is not active.';
  if (isAiTurn(session)) return 'Please wait for the AI move.';
  if (!isValidCellIndex(index, session.boardSize)) return 'That cell is outside the board.';
  if (session.board[index] !== null) return 'That cell is already taken.';
  return 'That move is not allowed.';
}

function applyMove(state: GameState, index: number, meta?: Meta, aiMove = false): GameState {
  const session = state.session;
  if (!session) return { ...state, notice: messageFor(session, index) };
  if (!aiMove && isAiTurn(session)) {
    return { ...state, notice: 'Please wait for the AI move.' };
  }
  if (!isLegalMove(session, index)) {
    return { ...state, notice: messageFor(session, index) };
  }

  const symbol = session.activeSymbol;
  const board = applyMoveToBoard(session.board, session.boardSize, index, symbol);
  const evaluation = evaluateBoard(board, session.boardSize, symbol);
  const completed = evaluation.status !== 'ACTIVE';
  const next: Session = {
    ...session,
    board,
    moves: [...session.moves, buildMove(session.boardSize, index, symbol)],
    activeSymbol: completed ? symbol : opponentOf(symbol),
    status: evaluation.status as GameStatus,
    winningLine: evaluation.winningLine,
    winner: evaluation.winner,
    version: session.version + 1,
    completedAt: completed ? nowIso(meta) : null,
  };
  return withRecord({ ...state, aiThinking: false, notice: null }, next);
}

/** Pure state reducer managing game setup, moves, AI turn coordination, and lifecycle. */
export function gameReducer(state: GameState, action: GameAction): GameState {
  switch (action.type) {
    case 'configure':
      return { ...state, config: { ...state.config, ...action.config } };

    case 'start':
    case 'restart':
      return resetSessionState(state, createSession(state.config, action.firstSymbol, action.meta));

    case 'move':
      return applyMove(state, action.index, action.meta);

    case 'beginAiTurn':
      if (!state.session || !isAiTurn(state.session) || state.session.status !== 'ACTIVE') return state;
      if (action.token !== state.aiToken) return state;
      return { ...state, aiThinking: true };

    case 'completeAiTurn': {
      const session = state.session;
      if (!session || action.token !== state.aiToken || !isAiTurn(session)) return state;
      return applyMove({ ...state, aiThinking: false }, action.index, action.meta, true);
    }

    case 'cancel':
    case 'newGame':
      return resetSessionState(state, null);

    case 'restore': {
      const restored = { ...action.session };
      return withRecord(resetSessionState(state, restored), restored);
    }

    case 'dismissNotice':
      return { ...state, notice: null };

    default:
      return state;
  }
}
