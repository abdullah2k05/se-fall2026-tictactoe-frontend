import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { GameRecord, HistoryResult } from '../domain/types';
import { fetchHistory } from '../services/apiClient';
import { HistoryView } from './HistoryView';

vi.mock('../services/apiClient', () => ({ fetchHistory: vi.fn() }));

const OLD_DATE = '2026-11-04T10:00:00.000Z';
const NEW_DATE = '2026-11-05T10:00:00.000Z';

function record(id: string, overrides: Partial<GameRecord> = {}): GameRecord {
  return {
    id,
    idempotencyKey: id,
    boardSize: 3,
    mode: 'friend',
    result: 'win',
    winner: 'X',
    humanSymbol: 'X',
    aiSymbol: null,
    completedAt: OLD_DATE,
    moves: [],
    ...overrides,
  };
}

function history(records: GameRecord[], overrides: Partial<HistoryResult> = {}): HistoryResult {
  return { records, source: 'server', complete: true, ...overrides };
}

beforeEach(() => {
  vi.mocked(fetchHistory).mockReset();
});

describe('HistoryView', () => {
  it('shows loading before the history request resolves', async () => {
    let resolveRequest!: (value: HistoryResult) => void;
    vi.mocked(fetchHistory).mockReturnValue(new Promise((resolve) => {
      resolveRequest = resolve;
    }));

    render(<HistoryView onBack={vi.fn()} />);
    expect(screen.getByRole('status')).toHaveTextContent('Loading history');
    resolveRequest(history([]));
    expect(await screen.findByText('No completed games yet.')).toBeInTheDocument();
  });

  it('renders validated game details newest first', async () => {
    vi.mocked(fetchHistory).mockResolvedValue(history([
      record('older'),
      record('newer', {
        boardSize: 4,
        mode: 'ai',
        winner: 'O',
        humanSymbol: 'X',
        completedAt: NEW_DATE,
      }),
      record('draw', { result: 'draw', winner: null, completedAt: '2026-11-04T12:00:00.000Z' }),
    ]));

    render(<HistoryView onBack={vi.fn()} />);
    const list = await screen.findByRole('list', { name: 'Completed games' });
    const items = within(list).getAllByRole('listitem');
    expect(items[0]).toHaveTextContent('4×4 · Play with AI');
    expect(items[0]).toHaveTextContent('Winner: O');
    expect(items[0].querySelector('time')).toHaveAttribute('datetime', NEW_DATE);
    expect(items[1]).toHaveTextContent('Draw');
    expect(items[2]).toHaveTextContent('3×3 · Play with a friend');
  });

  it('shows the empty state when no records are available', async () => {
    vi.mocked(fetchHistory).mockResolvedValue(history([]));
    render(<HistoryView onBack={vi.fn()} />);
    expect(await screen.findByText('No completed games yet.')).toBeInTheDocument();
  });

  it('shows cached history and pending sync state without hiding records', async () => {
    vi.mocked(fetchHistory).mockResolvedValue(history(
      [record('queued', { pending: true })],
      { source: 'cache', complete: false },
    ));

    render(<HistoryView onBack={vi.fn()} />);
    expect(await screen.findByText('Showing locally cached history.')).toBeInTheDocument();
    expect(screen.getByText('Some games are queued and will sync when the backend is available.')).toBeInTheDocument();
    expect(screen.getByText('Pending sync')).toBeInTheDocument();
    expect(screen.getByRole('listitem')).toHaveTextContent('3×3 · Play with a friend');
  });

  it('filters by mode and board size and explains an empty filtered result', async () => {
    const user = userEvent.setup();
    vi.mocked(fetchHistory).mockResolvedValue(history([
      record('friend-3'),
      record('ai-3', { mode: 'ai' }),
      record('friend-4', { boardSize: 4 }),
    ]));

    render(<HistoryView onBack={vi.fn()} />);
    await screen.findByRole('list', { name: 'Completed games' });
    await user.selectOptions(screen.getByRole('combobox', { name: 'Filter by mode' }), 'friend');
    await user.selectOptions(screen.getByRole('combobox', { name: 'Filter by board size' }), '4');
    expect(screen.getAllByRole('listitem')).toHaveLength(1);
    expect(screen.getByText('4×4 · Play with a friend')).toBeInTheDocument();

    await user.selectOptions(screen.getByRole('combobox', { name: 'Filter by mode' }), 'ai');
    expect(screen.getByText('No games match the selected filters.')).toBeInTheDocument();
  });

  it('retries after an unexpected request error', async () => {
    const user = userEvent.setup();
    vi.mocked(fetchHistory)
      .mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValueOnce(history([record('recovered', { boardSize: 4 })]));

    render(<HistoryView onBack={vi.fn()} />);
    expect(await screen.findByRole('alert')).toHaveTextContent('offline');
    await user.click(screen.getByRole('button', { name: 'Retry' }));
    expect(await screen.findByRole('list', { name: 'Completed games' })).toHaveTextContent('4×4');
    expect(fetchHistory).toHaveBeenCalledTimes(2);
  });

  it('calls the Back action', async () => {
    const user = userEvent.setup();
    const onBack = vi.fn();
    vi.mocked(fetchHistory).mockResolvedValue(history([]));

    render(<HistoryView onBack={onBack} />);
    await user.click(screen.getByRole('button', { name: 'Back to Setup' }));
    await waitFor(() => expect(onBack).toHaveBeenCalledTimes(1));
  });
  it('reloads quietly when the pending count changes, so a synced game loses its badge', async () => {
    vi.mocked(fetchHistory)
      .mockResolvedValueOnce(history([record('queued', { pending: true })], { source: 'cache', complete: false }))
      .mockResolvedValueOnce(history([record('queued')]));

    const { rerender } = render(<HistoryView onBack={vi.fn()} refreshKey={1} />);
    expect(await screen.findByText('Pending sync')).toBeInTheDocument();

    rerender(<HistoryView onBack={vi.fn()} refreshKey={0} />);
    await waitFor(() => expect(screen.queryByText('Pending sync')).not.toBeInTheDocument());
    expect(screen.queryByText('Loading history…')).not.toBeInTheDocument();
    expect(screen.queryByText('Showing locally cached history.')).not.toBeInTheDocument();
    expect(fetchHistory).toHaveBeenCalledTimes(2);
  });

  it('does not reload when re-rendered with the same refresh key', async () => {
    vi.mocked(fetchHistory).mockResolvedValue(history([record('one')]));
    const { rerender } = render(<HistoryView onBack={vi.fn()} refreshKey={0} />);
    expect(await screen.findByRole('list', { name: 'Completed games' })).toBeInTheDocument();
    rerender(<HistoryView onBack={vi.fn()} refreshKey={0} />);
    expect(fetchHistory).toHaveBeenCalledTimes(1);
  });
});
