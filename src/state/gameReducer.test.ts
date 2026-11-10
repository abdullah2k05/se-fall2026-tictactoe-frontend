import { describe, expect, it } from 'vitest';
import { createBoard } from '../domain/rules';
import type { Session } from '../domain/types';
import { createSession, gameReducer, initialGameState, toRecord } from '../state/gameReducer';

const start = (firstSymbol: 'X' | 'O' = 'X', mode: 'friend' | 'ai' = 'friend') => {
  let state = gameReducer(initialGameState, { type: 'configure', config: { mode } });
  state = gameReducer(state, { type: 'start', firstSymbol, meta: { id: 'game-1', now: '2026-11-04T10:00:00.000Z' } });
  return state;
};

const play = (indices: number[], firstSymbol: 'X' | 'O' = 'X', mode: 'friend' | 'ai' = 'friend') => {
  let state = start(firstSymbol, mode);
  for (const index of indices) {
    state = gameReducer(state, { type: 'move', index, meta: { now: '2026-11-04T10:01:00.000Z' } });
  }
  return state;
};

describe('session creation', () => {
  it('creates an active session from the configuration', () => {
    const state = start('O');
    expect(state.session).toMatchObject({
      id: 'game-1',
      mode: 'friend',
      boardSize: 3,
      humanSymbol: 'X',
      aiSymbol: null,
      activeSymbol: 'O',
      status: 'ACTIVE',
      version: 0,
    });
    expect(state.session?.board).toEqual(createBoard(3));
  });

  it('assigns the complementary symbol to the AI', () => {
    const state = gameReducer(initialGameState, { type: 'configure', config: { mode: 'ai', humanSymbol: 'O' } });
    const started = gameReducer(state, { type: 'start', firstSymbol: 'O', meta: { id: 'g', now: 'now' } });
    expect(started.session?.aiSymbol).toBe('X');
  });

  it('updates configuration partially', () => {
    const state = gameReducer(initialGameState, { type: 'configure', config: { boardSize: 4 } });
    expect(state.config.boardSize).toBe(4);
    expect(state.config.mode).toBe('friend');
  });
});

describe('moves', () => {
  it('places a symbol, records the move and alternates the turn', () => {
    const state = play([4]);
    expect(state.session?.board[4]).toBe('X');
    expect(state.session?.activeSymbol).toBe('O');
    expect(state.session?.moves).toHaveLength(1);
    expect(state.session?.version).toBe(1);
  });

  it('rejects occupied cells without changing the turn or version', () => {
    let state = play([4]);
    const before = state.session;
    state = gameReducer(state, { type: 'move', index: 4 });
    expect(state.session).toEqual(before);
    expect(state.notice).toMatch(/already taken/);
  });

  it('rejects out-of-range moves', () => {
    let state = start();
    state = gameReducer(state, { type: 'move', index: 99 });
    expect(state.notice).toMatch(/outside/);
    expect(state.session?.moves).toHaveLength(0);
  });

  it('requires an active session', () => {
    const state = gameReducer(initialGameState, { type: 'move', index: 0 });
    expect(state.notice).toMatch(/Start a game/);
  });

  it('rejects human input while the AI is on turn', () => {
    let state = gameReducer(initialGameState, { type: 'configure', config: { mode: 'ai' } });
    state = gameReducer(state, { type: 'start', firstSymbol: 'O', meta: { id: 'g', now: 'now' } });
    state = gameReducer(state, { type: 'move', index: 0 });
    expect(state.session?.moves).toHaveLength(0);
    expect(state.notice).toMatch(/wait for the AI/);
  });

  it('dismisses notices', () => {
    let state = gameReducer(start(), { type: 'move', index: 99 });
    state = gameReducer(state, { type: 'dismissNotice' });
    expect(state.notice).toBeNull();
  });
});

describe('game completion', () => {
  it('detects a win, stores the line and creates exactly one record', () => {
    const state = play([0, 3, 1, 4, 2]);
    expect(state.session?.status).toBe('WON');
    expect(state.session?.winner).toBe('X');
    expect(state.session?.winningLine?.indices).toEqual([0, 1, 2]);
    expect(state.session?.resultRecorded).toBe(true);
    expect(state.lastCompleted?.id).toBe('game-1#result');
    expect(state.lastCompleted?.result).toBe('win');

    const after = gameReducer(state, { type: 'move', index: 8 });
    expect(after.lastCompleted).toEqual(state.lastCompleted);
    expect(after.session?.version).toBe(state.session?.version);
    expect(after.notice).toMatch(/ended/);
  });

  it('detects a draw and records no winner', () => {
    const state = play([0, 1, 2, 4, 3, 5, 7, 6, 8]);
    expect(state.session?.status).toBe('DRAW');
    expect(state.session?.winner).toBeNull();
    expect(state.lastCompleted?.result).toBe('draw');
    expect(state.lastCompleted?.winner).toBeNull();
  });

  it('refuses to build a record for an unfinished game', () => {
    expect(() => toRecord(start().session as Session)).toThrow(/completed/);
  });

  it('keeps the record identifier stable for idempotency', () => {
    const state = play([0, 3, 1, 4, 2]);
    const session = state.session as Session;
    expect(toRecord(session).id).toBe(toRecord(session).idempotencyKey);
    expect(toRecord(session).id).toBe('game-1#result');
  });
});

describe('AI turns', () => {
  it('computes and applies one AI move, then returns the turn', () => {
    let state = play([0], 'X', 'ai');
    expect(state.session?.activeSymbol).toBe('O');
    state = gameReducer(state, { type: 'beginAiTurn', token: state.aiToken });
    expect(state.aiThinking).toBe(true);
    state = gameReducer(state, { type: 'completeAiTurn', index: 4, token: state.aiToken, meta: { now: 'now' } });
    expect(state.aiThinking).toBe(false);
    expect(state.session?.board[4]).toBe('O');
    expect(state.session?.activeSymbol).toBe('X');
  });

  it('ignores a stale AI result after a restart', () => {
    let state = play([0], 'X', 'ai');
    const staleToken = state.aiToken;
    state = gameReducer(state, { type: 'restart', firstSymbol: 'X', meta: { id: 'game-2', now: 'now' } });
    const before = state.session;
    state = gameReducer(state, { type: 'completeAiTurn', index: 4, token: staleToken });
    expect(state.session).toEqual(before);
  });

  it('ignores beginAiTurn for friend mode or the human turn', () => {
    const friend = play([0]);
    expect(gameReducer(friend, { type: 'beginAiTurn', token: friend.aiToken })).toEqual(friend);

    const aiHumanTurn = play([0], 'X', 'ai');
    const humanTurn = gameReducer(aiHumanTurn, { type: 'completeAiTurn', index: 4, token: aiHumanTurn.aiToken });
    expect(humanTurn.aiThinking).toBe(false);
  });
});

describe('controls', () => {
  it('restarts with the same configuration and a fresh board', () => {
    let state = play([0, 1]);
    state = gameReducer(state, { type: 'restart', firstSymbol: 'O', meta: { id: 'game-2', now: 'now' } });
    expect(state.session?.id).toBe('game-2');
    expect(state.session?.board.every((cell) => cell === null)).toBe(true);
    expect(state.session?.activeSymbol).toBe('O');
    expect(state.aiToken).toBeGreaterThan(1);
  });

  it('cancels and clears the session', () => {
    const state = gameReducer(play([0]), { type: 'cancel' });
    expect(state.session).toBeNull();
    expect(state.notice).toBeNull();
  });

  it('starts a new game through setup', () => {
    const state = gameReducer(play([0]), { type: 'newGame' });
    expect(state.session).toBeNull();
    expect(state.config.mode).toBe('friend');
  });
});

describe('restore', () => {
  it('restores an active session', () => {
    const session = start().session as Session;
    const state = gameReducer(initialGameState, { type: 'restore', session });
    expect(state.session).toEqual(session);
    expect(state.lastCompleted).toBeNull();
  });

  it('finalizes an unrecorded completed session exactly once', () => {
    const session: Session = {
      ...(start().session as Session),
      status: 'WON',
      winner: 'X',
      completedAt: '2026-11-04T10:00:00.000Z',
      resultRecorded: false,
    };
    const restored = gameReducer(initialGameState, { type: 'restore', session });
    expect(restored.session?.resultRecorded).toBe(true);
    expect(restored.lastCompleted?.id).toBe('game-1#result');

    const again = gameReducer(restored, { type: 'restore', session });
    expect(again.lastCompleted).toEqual(restored.lastCompleted);
  });
});

describe('createSession', () => {
  it('supports an injected id and time for deterministic tests', () => {
    const session = createSession(
      { mode: 'friend', boardSize: 4, humanSymbol: 'O' },
      'X',
      { id: 'fixed', now: '2026-01-01T00:00:00.000Z' },
    );
    expect(session.id).toBe('fixed');
    expect(session.startedAt).toBe('2026-01-01T00:00:00.000Z');
    expect(session.board).toHaveLength(16);
  });
});
