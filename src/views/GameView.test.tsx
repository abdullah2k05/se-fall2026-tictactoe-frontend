import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { StrictMode, useCallback, useReducer, type Dispatch } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { computeMove } from '../ai/ai';
import type { GameConfig, GameRecord, Symbol } from '../domain/types';
import { fetchHistory } from '../services/apiClient';
import { gameReducer, initialGameState, type GameAction, type GameState } from '../state/gameReducer';
import { AI_MOVE_DELAY_MS, GameView } from './GameView';

vi.mock('../ai/ai', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../ai/ai')>();
  return { ...actual, computeMove: vi.fn(actual.computeMove) };
});
vi.mock('../services/apiClient', () => ({ fetchHistory: vi.fn() }));

const NOW = '2026-01-01T00:00:00.000Z';
const X_WINS = [0, 3, 1, 4, 2];
const DRAW = [0, 1, 2, 4, 3, 5, 7, 6, 8];
const AI_GAME: Partial<GameConfig> = { mode: 'ai', humanSymbol: 'X' };

function stateWith(config: Partial<GameConfig> = {}, moves: number[] = [], firstSymbol: Symbol = 'X'): GameState {
  const actions: GameAction[] = [
    { type: 'configure', config },
    { type: 'start', firstSymbol, meta: { id: 'game-1', now: NOW } },
    ...moves.map((index): GameAction => ({ type: 'move', index, meta: { now: NOW } })),
  ];
  return actions.reduce(gameReducer, initialGameState);
}

/** Mounts GameView on the real reducer and records every dispatched action. */
function renderGame(initial: GameState) {
  const actions: GameAction[] = [];
  const current = { state: initial, dispatch: (() => undefined) as Dispatch<GameAction> };

  function Harness() {
    const [state, dispatch] = useReducer(gameReducer, initial);
    const recordingDispatch = useCallback((action: GameAction) => {
      actions.push(action);
      dispatch(action);
    }, []);
    current.state = state;
    current.dispatch = recordingDispatch;
    return <GameView state={state} dispatch={recordingDispatch} />;
  }

  const view = render(<Harness />);
  const ofType = (type: GameAction['type']) => actions.filter((action) => action.type === type);
  return { ...view, actions, current, ofType };
}

function cells(): HTMLElement[] {
  return within(screen.getByRole('group', { name: /game board/ })).getAllByRole('button');
}

function marks(state: GameState): number {
  return state.session?.board.filter((cell) => cell !== null).length ?? 0;
}

function record(id: string, winner: Symbol | null, overrides: Partial<GameRecord> = {}): GameRecord {
  return {
    id,
    idempotencyKey: id,
    boardSize: 3,
    mode: 'friend',
    result: winner ? 'win' : 'draw',
    winner,
    humanSymbol: 'X',
    aiSymbol: null,
    completedAt: NOW,
    moves: [],
    ...overrides,
  };
}

beforeEach(() => {
  vi.mocked(computeMove).mockClear();
  vi.mocked(fetchHistory).mockReset();
  vi.mocked(fetchHistory).mockResolvedValue({ records: [], source: 'local', complete: true });
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('GameView board', () => {
  it('shows a message and no board without a session', () => {
    renderGame(initialGameState);
    expect(screen.getByText(/no active game/i)).toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it.each([
    [3, 9, 'Row 3, column 3, empty'],
    [4, 16, 'Row 4, column 4, empty'],
  ] as const)('renders a %dx%d board with labelled cells', async (boardSize, count, lastLabel) => {
    renderGame(stateWith({ boardSize }));
    await screen.findByText(/^Score:/);
    expect(cells()).toHaveLength(count);
    expect(cells()[0]).toHaveAccessibleName('Row 1, column 1, empty');
    expect(cells()[count - 1]).toHaveAccessibleName(lastLabel);
  });

  it('plays a clicked cell and passes the turn', async () => {
    const user = userEvent.setup();
    const { ofType } = renderGame(stateWith());
    expect(screen.getByRole('status')).toHaveTextContent("Player X's turn");

    await user.click(cells()[4]);
    expect(ofType('move')).toEqual([{ type: 'move', index: 4 }]);
    expect(cells()[4]).toHaveAccessibleName('Row 2, column 2, X');
    expect(screen.getByRole('status')).toHaveTextContent("Player O's turn");
    expect(screen.getByText('▶ Current turn').closest('li')).toHaveTextContent('Player O');
  });

  it.each(['{Enter}', ' '])('plays the focused cell with key "%s"', async (key) => {
    const user = userEvent.setup();
    const { ofType } = renderGame(stateWith());
    await user.tab();
    expect(cells()[0]).toHaveFocus();
    await user.tab();
    await user.keyboard(key);
    expect(ofType('move')).toEqual([{ type: 'move', index: 1 }]);
  });

  it('explains an occupied cell, keeps the board, and lets the notice be dismissed', async () => {
    const user = userEvent.setup();
    const { current } = renderGame(stateWith({}, [0]));
    const before = current.state.session;

    await user.click(cells()[0]);
    expect(screen.getByText('That cell is already taken.').parentElement).toHaveAttribute('aria-live', 'polite');
    expect(current.state.session).toBe(before);

    await user.click(screen.getByRole('button', { name: 'Dismiss notice' }));
    expect(screen.queryByText('That cell is already taken.')).not.toBeInTheDocument();
  });
});

describe('GameView results', () => {
  it('announces the winner and marks the winning line without relying on colour', async () => {
    const user = userEvent.setup();
    const { current } = renderGame(stateWith({}, X_WINS));

    expect(screen.getByRole('status')).toHaveTextContent('Player X wins!');
    expect(screen.getByRole('status')).toHaveTextContent('row 1 column 1, row 1 column 2, row 1 column 3');
    expect(screen.getAllByRole('button', { name: /winning line/ })).toEqual(cells().slice(0, 3));
    expect(cells()[0]).toHaveAttribute('data-winning', 'true');
    expect(screen.getByTestId('winning-strike')).toBeInTheDocument();

    const finished = current.state.session;
    await user.click(cells()[8]);
    expect(screen.getByText(/the game has ended/i)).toBeInTheDocument();
    expect(current.state.session).toBe(finished);
  });

  it('announces a draw with no winning line', async () => {
    renderGame(stateWith({}, DRAW));
    await screen.findByText(/^Score:/);
    expect(screen.getByRole('status')).toHaveTextContent("It's a draw!");
    expect(screen.queryByRole('button', { name: /winning line/ })).not.toBeInTheDocument();
  });

  it('offers only New Game once finished and dispatches it', async () => {
    const user = userEvent.setup();
    const { actions } = renderGame(stateWith({}, X_WINS));
    expect(screen.queryByRole('button', { name: 'Restart' })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'New Game' }));
    expect(actions).toEqual([{ type: 'newGame' }]);
  });
});

describe('GameView controls', () => {
  it('restarts immediately when no move was made', async () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.9);
    const user = userEvent.setup();
    const { actions } = renderGame(stateWith());
    await user.click(screen.getByRole('button', { name: 'Restart' }));
    expect(actions).toEqual([{ type: 'restart', firstSymbol: 'O' }]);
  });

  it('asks before restarting a game in progress', async () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.1);
    const user = userEvent.setup();
    const { actions, current } = renderGame(stateWith({}, [0]));

    await user.click(screen.getByRole('button', { name: 'Restart' }));
    expect(screen.getByRole('alertdialog')).toHaveAccessibleName(/restart this game/i);
    expect(screen.getByRole('button', { name: 'Keep playing' })).toHaveFocus();
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Restart' })).toHaveFocus();
    expect(actions).toEqual([]);

    await user.click(screen.getByRole('button', { name: 'Restart' }));
    await user.click(screen.getByRole('button', { name: 'Yes, restart' }));
    expect(actions).toEqual([{ type: 'restart', firstSymbol: 'X' }]);
    expect(marks(current.state)).toBe(0);
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
  });

  it('cancels an empty game directly and a started game after confirmation', async () => {
    const user = userEvent.setup();
    const empty = renderGame(stateWith());
    await user.click(screen.getByRole('button', { name: 'Cancel Game' }));
    expect(empty.actions).toEqual([{ type: 'cancel' }]);
    empty.unmount();

    const started = renderGame(stateWith({}, [0]));
    await user.click(screen.getByRole('button', { name: 'Cancel Game' }));
    expect(started.actions).toEqual([]);
    await user.click(screen.getByRole('button', { name: 'Yes, cancel game' }));
    expect(started.actions).toEqual([{ type: 'cancel' }]);
    expect(started.current.state.lastCompleted).toBeNull();
  });

  it('restarts a restored game with its own mode and board size', async () => {
    const user = userEvent.setup();
    const session = stateWith({ boardSize: 4, humanSymbol: 'O' }).session!;
    const { current } = renderGame(gameReducer(initialGameState, { type: 'restore', session }));
    expect(current.state.config.boardSize).toBe(3);

    await user.click(screen.getByRole('button', { name: 'Restart' }));
    expect(current.state.session).toMatchObject({ boardSize: 4, humanSymbol: 'O' });
  });
});

describe('GameView AI turns', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  const advance = (ms = AI_MOVE_DELAY_MS) => act(async () => vi.advanceTimersByTimeAsync(ms));
  const click = (element: HTMLElement) => act(async () => element.click());

  it('plays exactly one move per AI turn using computeMove and the matching token', async () => {
    const start = stateWith(AI_GAME, [0]);
    const { actions, current } = renderGame(start);
    expect(actions).toEqual([{ type: 'beginAiTurn', token: start.aiToken }]);
    expect(screen.getByRole('status')).toHaveTextContent('AI is thinking…');

    await advance();
    expect(computeMove).toHaveBeenCalledExactlyOnceWith(start.session!.board, 'O', 3);
    const index = vi.mocked(computeMove).mock.results[0].value as number;
    expect(actions.at(-1)).toEqual({ type: 'completeAiTurn', index, token: start.aiToken });

    await advance(5000);
    expect(actions).toHaveLength(2);
    expect(marks(current.state)).toBe(2);
    expect(screen.getByRole('status')).toHaveTextContent('Your turn (X)');
  });

  it('lets the AI open the game on 4x4', async () => {
    const { current } = renderGame(stateWith({ ...AI_GAME, boardSize: 4 }, [], 'O'));
    await advance();
    expect(marks(current.state)).toBe(1);
    expect(current.state.session?.activeSymbol).toBe('X');
  });

  it('blocks and explains human input while the AI is thinking', async () => {
    const { current } = renderGame(stateWith(AI_GAME, [0]));
    cells().forEach((cell) => expect(cell).toHaveAttribute('aria-disabled', 'true'));

    await click(cells()[8]);
    expect(screen.getByText('Please wait for the AI move.')).toBeInTheDocument();
    expect(marks(current.state)).toBe(1);

    await advance();
    expect(marks(current.state)).toBe(2);
    expect(computeMove).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['Restart', 'Yes, restart'],
    ['Cancel Game', 'Yes, cancel game'],
  ])('drops the pending AI move after %s', async (button, confirm) => {
    vi.spyOn(Math, 'random').mockReturnValue(0.1);
    const { current, ofType } = renderGame(stateWith(AI_GAME, [0]));
    await click(screen.getByRole('button', { name: button }));
    await click(screen.getByRole('button', { name: confirm }));
    await advance(5000);
    expect(ofType('completeAiTurn')).toEqual([]);
    expect(marks(current.state)).toBe(0);
  });

  it('ignores a stale token and drops the pending move on unmount', async () => {
    const start = stateWith(AI_GAME, [0]);
    const { current, ofType, unmount } = renderGame(start);
    act(() => current.dispatch({ type: 'completeAiTurn', index: 5, token: start.aiToken - 1 }));
    expect(marks(current.state)).toBe(1);

    unmount();
    await advance(5000);
    expect(ofType('completeAiTurn')).toHaveLength(1);
    expect(computeMove).not.toHaveBeenCalled();
  });

  it('plays a single AI move under StrictMode', async () => {
    const start = stateWith(AI_GAME, [0]);
    let latest = start;
    function App() {
      const [state, dispatch] = useReducer(gameReducer, start);
      latest = state;
      return <GameView state={state} dispatch={dispatch} />;
    }
    render(
      <StrictMode>
        <App />
      </StrictMode>,
    );
    await advance(5000);
    expect(computeMove).toHaveBeenCalledTimes(1);
    expect(marks(latest)).toBe(2);
  });

  it('reports when the AI has no move instead of waiting forever', async () => {
    vi.mocked(computeMove).mockReturnValueOnce(null);
    const { ofType } = renderGame(stateWith(AI_GAME, [0]));
    await advance();
    expect(ofType('completeAiTurn')).toEqual([]);
    expect(screen.getByRole('alert')).toHaveTextContent('The AI could not find a move');
    expect(screen.queryByText('AI is thinking…')).not.toBeInTheDocument();
  });

  it('never runs the AI in friend mode, on the human turn, or after the game', async () => {
    for (const state of [stateWith({}, [0]), stateWith(AI_GAME), stateWith({}, X_WINS)]) {
      const { actions, unmount } = renderGame(state);
      await advance(5000);
      expect(actions).toEqual([]);
      unmount();
    }
    expect(computeMove).not.toHaveBeenCalled();
  });
});

describe('GameView score strip', () => {
  const scoreFor = (label: string) => screen.getByText(label).nextElementSibling;

  it('counts only matching games and adds one finished on screen once', async () => {
    vi.mocked(fetchHistory).mockResolvedValue({
      records: [record('a', 'X'), record('b', 'O'), record('c', null), record('d', 'X', { boardSize: 4 })],
      source: 'local',
      complete: true,
    });
    const user = userEvent.setup();
    renderGame(stateWith({}, X_WINS.slice(0, -1)));
    await waitFor(() => expect(scoreFor('X wins')).toHaveTextContent('1'));
    expect(scoreFor('O wins')).toHaveTextContent('1');
    expect(scoreFor('Draws')).toHaveTextContent('1');

    await user.click(cells()[2]);
    expect(scoreFor('X wins')).toHaveTextContent('2');
  });

  it('scores AI games from the human side and labels cached data', async () => {
    const ai = { mode: 'ai', humanSymbol: 'O', aiSymbol: 'X' } as const;
    vi.mocked(fetchHistory).mockResolvedValue({
      records: [record('a', 'O', ai), record('b', 'X', ai), record('c', 'X', ai)],
      source: 'cache',
      complete: false,
    });
    renderGame(stateWith(AI_GAME));
    expect(await screen.findByText(/server could not be reached/i)).toBeInTheDocument();
    const strip = within(screen.getByRole('region', { name: 'Score' }));
    expect(strip.getByText('You').nextElementSibling).toHaveTextContent('1');
    expect(strip.getByText('AI').nextElementSibling).toHaveTextContent('2');
  });

  it('keeps the game playable when history cannot be read', async () => {
    vi.mocked(fetchHistory).mockRejectedValue(new Error('offline'));
    const user = userEvent.setup();
    const { current } = renderGame(stateWith());
    expect(await screen.findByText('Past scores are unavailable.')).toBeInTheDocument();
    await user.click(cells()[0]);
    expect(marks(current.state)).toBe(1);
  });
});
