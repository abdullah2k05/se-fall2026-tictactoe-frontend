import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { DEFAULT_CONFIG } from '../domain/types';
import { SetupView, type SetupViewProps } from './SetupView';

function renderSetup(overrides: Partial<SetupViewProps> = {}) {
  const props: SetupViewProps = {
    config: DEFAULT_CONFIG,
    hasActiveSession: false,
    cacheReset: false,
    online: true,
    pendingCount: 0,
    onConfigure: vi.fn(),
    onStart: vi.fn(),
    onOpenHistory: vi.fn(),
    onOpenStatistics: vi.fn(),
    ...overrides,
  };
  render(<SetupView {...props} />);
  return props;
}

describe('SetupView', () => {
  it('renders defaults and matching board preview', () => {
    renderSetup();
    expect(screen.getByRole('button', { name: 'Play with Friend' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: '3×3' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: 'X' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByLabelText('3 by 3 board preview')).toBeInTheDocument();
  });

  it('updates board preview for 4x4 and shows AI complementary symbol', () => {
    renderSetup({ config: { mode: 'ai', boardSize: 4, humanSymbol: 'O' } });
    expect(screen.getByLabelText('4 by 4 board preview')).toBeInTheDocument();
    expect(screen.getByText(/AI plays as/i)).toHaveTextContent('AI plays as X');
  });

  it('calls onConfigure when changing mode, board size, and symbol', async () => {
    const user = userEvent.setup();
    const props = renderSetup();

    await user.click(screen.getByRole('button', { name: 'Play with AI' }));
    expect(props.onConfigure).toHaveBeenCalledWith({ mode: 'ai' });

    await user.click(screen.getByRole('button', { name: '4×4' }));
    expect(props.onConfigure).toHaveBeenCalledWith({ boardSize: 4 });

    await user.click(screen.getByRole('button', { name: 'O' }));
    expect(props.onConfigure).toHaveBeenCalledWith({ humanSymbol: 'O' });
  });

  it('passes a valid starting symbol (X or O) on Start Game', async () => {
    const user = userEvent.setup();
    const onStart = vi.fn();
    renderSetup({ onStart });

    await user.click(screen.getByRole('button', { name: 'Start Game' }));
    expect(onStart).toHaveBeenCalledTimes(1);
    expect(['X', 'O']).toContain(onStart.mock.calls[0][0]);
  });

  it('disables configuration controls while an active session exists', () => {
    renderSetup({ hasActiveSession: true });
    expect(screen.getByRole('button', { name: 'Start Game' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Play with AI' })).toBeDisabled();
    expect(screen.getByText(/game is currently active/i)).toBeInTheDocument();
  });

  it('navigates to History and Statistics', async () => {
    const user = userEvent.setup();
    const props = renderSetup();

    await user.click(screen.getByRole('button', { name: 'History' }));
    await user.click(screen.getByRole('button', { name: 'Statistics' }));
    expect(props.onOpenHistory).toHaveBeenCalledTimes(1);
    expect(props.onOpenStatistics).toHaveBeenCalledTimes(1);
  });
});
