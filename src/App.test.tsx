import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { AppHeader } from './components/layout/AppHeader';
import { BoardPreview } from './components/ui/BoardPreview';
import { Notice } from './components/ui/Notice';

describe('Shared UI shell components', () => {
  it('renders AppHeader navigation and connectivity status', async () => {
    const user = userEvent.setup();
    const onNavigate = vi.fn();

    render(
      <AppHeader
        route="setup"
        hasSession={true}
        online={false}
        syncing={false}
        pendingCount={2}
        onNavigate={onNavigate}
      />,
    );

    expect(screen.getByText('Offline')).toBeInTheDocument();
    expect(screen.getByText('Pending sync: 2')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Setup' })).toHaveAttribute('aria-current', 'page');

    await user.click(screen.getByRole('button', { name: 'Game' }));
    expect(onNavigate).toHaveBeenCalledWith('game');
  });

  it('renders BoardPreview with correct label', () => {
    render(<BoardPreview boardSize={4} />);
    expect(screen.getByLabelText('4 by 4 board preview')).toBeInTheDocument();
  });

  it('renders Notice and supports dismissing', async () => {
    const user = userEvent.setup();
    const onDismiss = vi.fn();

    render(<Notice tone="warning" message="Saved data could not be read and was reset." onDismiss={onDismiss} />);
    expect(screen.getByText('Saved data could not be read and was reset.')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Dismiss notice' }));
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });
});
