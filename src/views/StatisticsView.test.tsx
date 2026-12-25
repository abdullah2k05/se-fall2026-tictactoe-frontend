import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { GameRecord, HistoryResult } from '../domain/types';
import { fetchHistory } from '../services/apiClient';
import { StatisticsView } from './StatisticsView';

vi.mock('../services/apiClient', () => ({ fetchHistory: vi.fn() }));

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
    completedAt: '2026-11-04T10:00:00.000Z',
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

describe('StatisticsView', () => {
  it('shows loading while fetching and then displays aggregated statistics', async () => {
    let resolveRequest!: (value: HistoryResult) => void;
    vi.mocked(fetchHistory).mockReturnValue(new Promise((resolve) => {
      resolveRequest = resolve;
    }));

    render(<StatisticsView onBack={vi.fn()} />);
    expect(screen.getByRole('status')).toHaveTextContent('Loading statistics');
    resolveRequest(history([
      record('win'),
      record('loss', { winner: 'O' }),
      record('draw', { result: 'draw', winner: null }),
    ]));

    const overall = await screen.findByRole('region', { name: 'Overall' });
    expect(within(overall).getByText('Games played').nextElementSibling).toHaveTextContent('3');
    expect(within(overall).getByText('Wins').nextElementSibling).toHaveTextContent('1');
    expect(within(overall).getByText('Losses').nextElementSibling).toHaveTextContent('1');
    expect(within(overall).getByText('Draws').nextElementSibling).toHaveTextContent('1');
    expect(within(overall).getByText('Win rate').nextElementSibling).toHaveTextContent('33.3%');
    expect(screen.getByRole('region', { name: 'Per-symbol breakdown' })).toBeInTheDocument();
  });

  it('shows explicit zero totals and a 0% rate for empty history', async () => {
    vi.mocked(fetchHistory).mockResolvedValue(history([]));
    render(<StatisticsView onBack={vi.fn()} />);

    expect(await screen.findByText('No completed games yet.')).toBeInTheDocument();
    const overall = screen.getByRole('region', { name: 'Overall' });
    expect(within(overall).getByText('Games played').nextElementSibling).toHaveTextContent('0');
    expect(within(overall).getByText('Win rate').nextElementSibling).toHaveTextContent('0%');
  });

  it('marks cached and local-only statistics and retains available totals', async () => {
    vi.mocked(fetchHistory).mockResolvedValue(history([record('cached')], { source: 'cache', complete: false }));
    render(<StatisticsView onBack={vi.fn()} />);

    expect(await screen.findByText('Statistics are based on cached data and may be incomplete.')).toBeInTheDocument();
    expect(screen.getByText('Showing locally cached history.')).toBeInTheDocument();
    expect(screen.getByText('Games played').nextElementSibling).toHaveTextContent('1');

    vi.mocked(fetchHistory).mockResolvedValue(history([record('local')], { source: 'local', complete: true }));
    await userEvent.setup().click(screen.getByRole('button', { name: 'Refresh statistics' }));
    expect(await screen.findByText('Showing locally stored history.')).toBeInTheDocument();
    expect(screen.getByText('Statistics are based on cached data and may be incomplete.')).toBeInTheDocument();
  });

  it('applies mode and board-size filters to the totals', async () => {
    const user = userEvent.setup();
    vi.mocked(fetchHistory).mockResolvedValue(history([
      record('friend-3'),
      record('ai-3', { mode: 'ai' }),
      record('friend-4', { boardSize: 4 }),
    ]));
    render(<StatisticsView onBack={vi.fn()} />);
    await screen.findByRole('region', { name: 'Overall' });

    await user.selectOptions(screen.getByRole('combobox', { name: 'Filter by mode' }), 'ai');
    await user.selectOptions(screen.getByRole('combobox', { name: 'Filter by board size' }), '4');
    expect(screen.getByText('No games match the selected filters.')).toBeInTheDocument();
    expect(screen.getByText('Games played').nextElementSibling).toHaveTextContent('0');
    expect(screen.getByText('Win rate').nextElementSibling).toHaveTextContent('0%');
  });

  it('retries after a request error', async () => {
    const user = userEvent.setup();
    vi.mocked(fetchHistory)
      .mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValueOnce(history([record('recovered')]));
    render(<StatisticsView onBack={vi.fn()} />);

    expect(await screen.findByRole('alert')).toHaveTextContent('offline');
    await user.click(screen.getByRole('button', { name: 'Retry' }));
    expect(await screen.findByText('Games played')).toBeInTheDocument();
    expect(screen.getByText('Games played').nextElementSibling).toHaveTextContent('1');
  });

  it('calls the Back action', async () => {
    const user = userEvent.setup();
    const onBack = vi.fn();
    vi.mocked(fetchHistory).mockResolvedValue(history([]));
    render(<StatisticsView onBack={onBack} />);

    await user.click(screen.getByRole('button', { name: 'Back to Setup' }));
    expect(onBack).toHaveBeenCalledTimes(1);
  });
});
