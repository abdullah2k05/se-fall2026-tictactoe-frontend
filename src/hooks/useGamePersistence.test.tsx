import { StrictMode, type ReactNode } from 'react';
import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { GameRecord, Session } from '../domain/types';
import {
  browserOnline,
  fetchHistory,
  flushPending,
  submitGame,
} from '../services/apiClient';
import { CACHE_KEY, clearCache, readCache, writeCache } from '../services/cache';
import { initialGameState, type GameState } from '../state/gameReducer';
import { useGamePersistence } from './useGamePersistence';

vi.mock('../services/apiClient', () => ({
  browserOnline: vi.fn(() => true),
  fetchHistory: vi.fn(async () => ({ records: [], source: 'local', complete: true })),
  flushPending: vi.fn(async () => ({ synced: 0, remaining: 0 })),
  submitGame: vi.fn(async (value: GameRecord) => ({
    record: value,
    persisted: true,
    source: 'local',
  })),
}));

const browserOnlineMock = vi.mocked(browserOnline);
const fetchHistoryMock = vi.mocked(fetchHistory);
const flushPendingMock = vi.mocked(flushPending);
const submitGameMock = vi.mocked(submitGame);

function session(overrides: Partial<Session> = {}): Session {
  return {
    id: 's1',
    mode: 'friend',
    boardSize: 3,
    humanSymbol: 'X',
    aiSymbol: null,
    board: Array(9).fill(null),
    activeSymbol: 'X',
    status: 'ACTIVE',
    moves: [],
    winningLine: null,
    winner: null,
    version: 0,
    startedAt: '2026-11-04T10:00:00.000Z',
    completedAt: null,
    resultRecorded: false,
    ...overrides,
  };
}

function record(overrides: Partial<GameRecord> = {}): GameRecord {
  return {
    id: 'r1',
    idempotencyKey: 'r1',
    boardSize: 3,
    mode: 'friend',
    result: 'win',
    winner: 'X',
    humanSymbol: 'X',
    aiSymbol: null,
    completedAt: '2026-11-04T10:00:00.000Z',
    moves: [{ index: 0, row: 0, col: 0, symbol: 'X' }],
    ...overrides,
  };
}

function state(overrides: Partial<GameState> = {}): GameState {
  return { ...initialGameState, ...overrides };
}

beforeEach(() => {
  clearCache();
  localStorage.clear();
  vi.resetAllMocks();
  browserOnlineMock.mockReturnValue(true);
  fetchHistoryMock.mockResolvedValue({ records: [], source: 'local', complete: true });
  flushPendingMock.mockResolvedValue({ synced: 0, remaining: 0 });
  submitGameMock.mockImplementation(async (value) => ({
    record: value,
    persisted: true,
    source: 'local',
  }));
});

describe('useGamePersistence', () => {
  it('restores a cached session on mount', async () => {
    const cached = session();
    writeCache({ session: cached });
    const dispatch = vi.fn();
    const { result } = renderHook(() => useGamePersistence(state(), dispatch));
    await waitFor(() => expect(result.current.ready).toBe(true));
    expect(dispatch).toHaveBeenCalledWith({ type: 'restore', session: cached });
  });

  it('reports a corrupt cache reset', async () => {
    localStorage.setItem(CACHE_KEY, '{invalid json');
    const { result } = renderHook(() => useGamePersistence(state(), vi.fn()));
    await waitFor(() => expect(result.current.cacheReset).toBe(true));
    expect(result.current.ready).toBe(true);
  });

  it('writes session changes to the cache', async () => {
    const initial = session();
    const dispatch = vi.fn();
    const { rerender } = renderHook(({ current }) => useGamePersistence(current, dispatch), {
      initialProps: { current: state({ session: initial }) },
    });
    await waitFor(() => expect(readCache().data.session?.id).toBe('s1'));
    rerender({ current: state({ session: session({ version: 3 }) }) });
    await waitFor(() => expect(readCache().data.session?.version).toBe(3));
  });

  it('submits each completed record once', async () => {
    const completed = record();
    const dispatch = vi.fn();
    const { rerender } = renderHook(({ current }) => useGamePersistence(current, dispatch), {
      initialProps: { current: state({ lastCompleted: completed }) },
    });
    await waitFor(() => expect(submitGameMock).toHaveBeenCalledTimes(1));
    rerender({ current: state({ lastCompleted: record({ id: completed.id }) }) });
    await waitFor(() => expect(submitGameMock).toHaveBeenCalledTimes(1));
  });

  it('reports queued records when submission fails', async () => {
    writeCache({ pending: [record({ id: 'p1', idempotencyKey: 'p1' })] });
    flushPendingMock.mockResolvedValue({ synced: 0, remaining: 1 });
    submitGameMock.mockResolvedValue({ record: record(), persisted: false, source: 'cache' });
    const { result } = renderHook(() => useGamePersistence(state(), vi.fn()));
    await waitFor(() => expect(result.current.lastError).toBe('Could not sync game data.'));
    expect(result.current.pendingCount).toBe(1);
  });

  it('flushes pending records when the browser comes online', async () => {
    renderHook(() => useGamePersistence(state(), vi.fn()));
    await waitFor(() => expect(flushPendingMock).toHaveBeenCalled());
    flushPendingMock.mockClear();
    await act(async () => {
      window.dispatchEvent(new Event('online'));
    });
    await waitFor(() => expect(flushPendingMock).toHaveBeenCalled());
  });

  it('restores only once under StrictMode double effects', async () => {
    writeCache({ session: session() });
    const dispatch = vi.fn();
    renderHook(() => useGamePersistence(state(), dispatch), {
      wrapper: ({ children }: { children: ReactNode }) => <StrictMode>{children}</StrictMode>,
    });
    await waitFor(() => expect(dispatch).toHaveBeenCalledTimes(1));
  });

  it('shows a user-safe error when sync fails', async () => {
    flushPendingMock.mockRejectedValue(new Error('secret token leaked'));
    const { result } = renderHook(() => useGamePersistence(state(), vi.fn()));
    await waitFor(() => expect(result.current.lastError).toBe('Could not sync game data.'));
    expect(result.current.lastError).not.toContain('secret');
  });

  it('retries pending records automatically when the backend recovers', async () => {
    writeCache({ pending: [record({ id: 'p1', idempotencyKey: 'p1' })] });
    flushPendingMock.mockResolvedValueOnce({ synced: 0, remaining: 1 });
    flushPendingMock.mockImplementationOnce(async () => {
      writeCache({ pending: [] });
      return { synced: 1, remaining: 0 };
    });
    const { result } = renderHook(() => useGamePersistence(state(), vi.fn()));
    await waitFor(() => expect(result.current.pendingCount).toBe(1));
    await waitFor(() => expect(result.current.pendingCount).toBe(0), { timeout: 4000 });
    expect(flushPendingMock).toHaveBeenCalledTimes(2);
  }, 10000);
});
