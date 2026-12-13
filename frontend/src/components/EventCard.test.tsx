import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { EventCard } from './EventCard';
import type { EventItem } from '../types';

function makeEvent(overrides: Partial<EventItem> = {}): EventItem {
  return {
    id: 'evt-1',
    eventCode: 'CONC-001',
    name: 'Midnight Acoustic Quartet',
    venue: 'SFJAZZ Center, San Francisco',
    category: 'concert',
    dateTime: new Date(Date.now() + 5 * 60 * 60 * 1000).toISOString(),
    ticketPrice: 65,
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
    expect(screen.getByRole('button', { name: /confirm \(\$40\)/i })).toBeInTheDocument();

    const plusBtn = screen.getByRole('button', { name: /increase tickets/i });
    await user.click(plusBtn);
    expect(screen.getByRole('button', { name: /confirm \(\$80\)/i })).toBeInTheDocument();
    expect(plusBtn).toBeDisabled();

    const minusBtn = screen.getByRole('button', { name: /decrease tickets/i });
    await user.click(minusBtn);
    expect(screen.getByRole('button', { name: /confirm \(\$40\)/i })).toBeInTheDocument();

    await user.click(minusBtn);
    expect(screen.getByRole('button', { name: /^book$/i })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /^book$/i }));
    await user.click(screen.getByRole('button', { name: /increase tickets/i }));
    await user.click(screen.getByRole('button', { name: /confirm \(\$80\)/i }));

    expect(onBook).toHaveBeenCalledWith('evt-1', 2);
  });

  it('disables booking when sold out or past and opens details when title is clicked', async () => {
    const user = userEvent.setup();
    const onSelect = vi.fn();
    const soldOut = makeEvent({ seatsAvailable: 0 });
    const { rerender } = render(
      <EventCard event={soldOut} onBook={vi.fn()} onSelect={onSelect} />,
    );
    expect(screen.getByRole('button', { name: /sold out/i })).toBeDisabled();

    await user.click(screen.getByRole('button', { name: /midnight acoustic quartet/i }));
    expect(onSelect).toHaveBeenCalledWith(soldOut);

    const started = makeEvent({
      seatsAvailable: 10,
      dateTime: new Date(Date.now() - 10 * 60 * 1000).toISOString(),
    });
    rerender(<EventCard event={started} onBook={vi.fn()} />);
    expect(screen.getByText(/closed/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^book$/i })).toBeDisabled();
  });

  it('caps the inline ticket stepper at 6 tickets even when more seats are available', async () => {
    const user = userEvent.setup();
    const event = makeEvent({ ticketPrice: 20, seatsAvailable: 25 });

    render(<EventCard event={event} onBook={vi.fn()} />);

    await user.click(screen.getByRole('button', { name: /^book$/i }));
    const plusBtn = screen.getByRole('button', { name: /increase tickets/i });

    for (let i = 1; i < 6; i += 1) {
      await user.click(plusBtn);
    }

    expect(plusBtn).toBeDisabled();
    expect(screen.getByRole('button', { name: /confirm \(\$120\)/i })).toBeInTheDocument();
  });
});
