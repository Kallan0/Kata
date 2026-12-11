import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { EventCard } from './EventCard';
import type { EventItem } from '../types';

function makeEvent(overrides: Partial<EventItem> = {}): EventItem {
  return {
    id: 'evt-1',
    eventCode: 'CONC-001',
    name: 'Midnight Symphony',
    venue: 'Royal Albert Hall',
    category: 'concert',
    dateTime: new Date(Date.now() + 5 * 60 * 60 * 1000).toISOString(),
    ticketPrice: 50,
    seatsAvailable: 3,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    ...overrides,
  };
}

describe('EventCard', () => {
  it('shows time-status badges for past, about-to-start, and starting-soon events', () => {
    const past = makeEvent({ dateTime: new Date(Date.now() - 60 * 60 * 1000).toISOString() });
    const soon = makeEvent({ dateTime: new Date(Date.now() + 90 * 60 * 1000).toISOString() });
    const hours = makeEvent({ dateTime: new Date(Date.now() + 6 * 60 * 60 * 1000).toISOString() });

    const { rerender } = render(<EventCard event={past} onBook={vi.fn()} />);
    expect(screen.getByText(/event has started/i)).toBeInTheDocument();

    rerender(<EventCard event={soon} onBook={vi.fn()} />);
    expect(screen.getByText(/about to start/i)).toBeInTheDocument();

    rerender(<EventCard event={hours} onBook={vi.fn()} />);
    expect(screen.getByText(/starts in 6h/i)).toBeInTheDocument();
  });

  it('expands inline stepper on Book click, caps at seatsAvailable, collapses at 0, and confirms booking', async () => {
    const user = userEvent.setup();
    const onBook = vi.fn().mockResolvedValue(undefined);
    const event = makeEvent({ ticketPrice: 40, seatsAvailable: 2 });

    render(<EventCard event={event} onBook={onBook} />);

    await user.click(screen.getByRole('button', { name: /^book$/i }));
    expect(screen.getByRole('button', { name: /confirm \(\$40\.00\)/i })).toBeInTheDocument();

    const plusBtn = screen.getByRole('button', { name: /increase tickets/i });
    await user.click(plusBtn);
    expect(screen.getByRole('button', { name: /confirm \(\$80\.00\)/i })).toBeInTheDocument();
    expect(plusBtn).toBeDisabled(); // Capped at seatsAvailable=2

    const minusBtn = screen.getByRole('button', { name: /decrease tickets/i });
    await user.click(minusBtn);
    expect(screen.getByRole('button', { name: /confirm \(\$40\.00\)/i })).toBeInTheDocument();

    // Clicking '-' at 1 collapses back to Book
    await user.click(minusBtn);
    expect(screen.getByRole('button', { name: /^book$/i })).toBeInTheDocument();

    // Re-open and confirm 2 tickets
    await user.click(screen.getByRole('button', { name: /^book$/i }));
    await user.click(screen.getByRole('button', { name: /increase tickets/i }));
    await user.click(screen.getByRole('button', { name: /confirm \(\$80\.00\)/i }));

    expect(onBook).toHaveBeenCalledWith('evt-1', 2);
  });

  it('disables booking when sold out or event has started', () => {
    const soldOut = makeEvent({ seatsAvailable: 0 });
    const { rerender } = render(<EventCard event={soldOut} onBook={vi.fn()} />);
    expect(screen.getByRole('button', { name: /sold out/i })).toBeDisabled();

    const started = makeEvent({
      seatsAvailable: 10,
      dateTime: new Date(Date.now() - 10 * 60 * 1000).toISOString(),
    });
    rerender(<EventCard event={started} onBook={vi.fn()} />);
    expect(screen.getByRole('button', { name: /event started/i })).toBeDisabled();
  });
});
