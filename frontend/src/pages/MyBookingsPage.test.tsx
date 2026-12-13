import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { MyBookingsPage } from './MyBookingsPage';
import type { BookingItem } from '../types';

function makeBooking(overrides: Partial<BookingItem> = {}): BookingItem {
  const futureIso = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
  return {
    id: 'bkg-1',
    userId: 'usr-1',
    eventId: 'evt-1',
    tickets: 2,
    totalPrice: 130,
    status: 'CONFIRMED',
    bookedAt: new Date().toISOString(),
    event: {
      id: 'evt-1',
      eventCode: 'CONC-001',
      name: 'Midnight Acoustic Quartet',
      venue: 'SFJAZZ Center, San Francisco',
      category: 'concert',
      dateTime: futureIso,
      ticketPrice: 65,
      seatsAvailable: 16,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
    ...overrides,
  };
}

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('MyBookingsPage', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('opens a confirmation popup on Cancel Booking click and cancels only after confirmation', async () => {
    const user = userEvent.setup();
    const initialBooking = makeBooking();
    const cancelledBooking = makeBooking({ status: 'CANCELLED' });

    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url = String(input);
      if (url.endsWith('/bookings/me')) {
        return jsonResponse({ bookings: [initialBooking] });
      }
      if (url.endsWith(`/bookings/${initialBooking.id}/cancel`) && init?.method === 'POST') {
        return jsonResponse({ booking: cancelledBooking });
      }
      return jsonResponse({ error: 'Not found' }, 404);
    });

    render(<MyBookingsPage />);

    await waitFor(() => {
      expect(screen.getByText('Midnight Acoustic Quartet')).toBeInTheDocument();
    });

    // Clicking Cancel Booking opens confirmation popup without calling cancel API yet
    await user.click(screen.getByRole('button', { name: /cancel booking/i }));

    const dialog = screen.getByRole('dialog');
    expect(dialog).toBeInTheDocument();
    expect(dialog).toHaveTextContent(/midnight acoustic quartet/i);
    expect(dialog).toHaveTextContent(/2 tickets/i);
    expect(dialog).toHaveTextContent(/\$130/);
    expect(fetchSpy).toHaveBeenCalledTimes(1); // Only initial GET /bookings/me

    // Dismissing keeps booking intact
    await user.click(screen.getByRole('button', { name: /keep booking/i }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(fetchSpy).toHaveBeenCalledTimes(1);

    // Re-open and confirm cancellation
    await user.click(screen.getByRole('button', { name: /cancel booking/i }));
    await user.click(screen.getByRole('button', { name: /confirm cancellation/i }));

    await waitFor(() => {
      expect(fetchSpy).toHaveBeenCalledWith(
        `/api/bookings/${initialBooking.id}/cancel`,
        expect.objectContaining({ method: 'POST', credentials: 'include' }),
      );
    });

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByText('CANCELLED')).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent(
      /cancelled booking for "midnight acoustic quartet"/i,
    );
  });
});
