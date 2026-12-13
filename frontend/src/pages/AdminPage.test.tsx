import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AdminPage } from './AdminPage';
import type { EventItem } from '../types';

function makeEvent(overrides: Partial<EventItem> = {}): EventItem {
  return {
    id: 'evt-1',
    eventCode: 'CONC-001',
    name: 'Midnight Acoustic Quartet',
    venue: 'SFJAZZ Center, San Francisco',
    category: 'concert',
    dateTime: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
    ticketPrice: 65,
    seatsAvailable: 18,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    ...overrides,
  };
}

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('AdminPage', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('styles Delete in black and requires confirmation before calling DELETE /api/events/:id', async () => {
    const user = userEvent.setup();
    const event = makeEvent();

    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url = String(input);
      if (url.includes('/events?includePast=true')) {
        return jsonResponse({ events: [event] });
      }
      if (url.endsWith(`/events/${event.id}`) && init?.method === 'DELETE') {
        return jsonResponse({ message: 'Event deleted successfully' });
      }
      return jsonResponse({ error: 'Not found' }, 404);
    });

    render(<AdminPage />);

    await waitFor(() => {
      expect(screen.getByText('Midnight Acoustic Quartet')).toBeInTheDocument();
    });

    const deleteBtn = screen.getByRole('button', { name: /^delete$/i });
    expect(deleteBtn.className).toContain('bg-black');

    // Clicking Delete opens confirmation dialog without calling DELETE API yet
    await user.click(deleteBtn);
    const dialog = screen.getByRole('dialog');
    expect(dialog).toHaveTextContent(/delete event\?/i);
    expect(dialog).toHaveTextContent(/midnight acoustic quartet/i);
    expect(dialog).toHaveTextContent(/CONC-001/);
    expect(fetchSpy).toHaveBeenCalledTimes(1);

    // Dismissing keeps event intact
    await user.click(screen.getByRole('button', { name: /keep event/i }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(fetchSpy).toHaveBeenCalledTimes(1);

    // Confirming calls DELETE /api/events/:id
    await user.click(screen.getByRole('button', { name: /^delete$/i }));
    const confirmDeleteBtn = screen.getByRole('button', { name: /confirm delete/i });
    expect(confirmDeleteBtn.className).toContain('bg-black');
    await user.click(confirmDeleteBtn);

    await waitFor(() => {
      expect(fetchSpy).toHaveBeenCalledWith(
        `/api/events/${event.id}`,
        expect.objectContaining({ method: 'DELETE', credentials: 'include' }),
      );
    });

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent(/deleted "midnight acoustic quartet"/i);
  });

  it('surfaces 409 Conflict error when deleting an event with bookings fails', async () => {
    const user = userEvent.setup();
    const event = makeEvent();

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url = String(input);
      if (url.includes('/events?includePast=true')) {
        return jsonResponse({ events: [event] });
      }
      if (url.endsWith(`/events/${event.id}`) && init?.method === 'DELETE') {
        return jsonResponse({ error: 'Cannot delete an event that has existing bookings' }, 409);
      }
      return jsonResponse({ error: 'Not found' }, 404);
    });

    render(<AdminPage />);

    await waitFor(() => {
      expect(screen.getByText('Midnight Acoustic Quartet')).toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: /^delete$/i }));
    await user.click(screen.getByRole('button', { name: /confirm delete/i }));

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(/existing bookings/i);
    });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByText('Midnight Acoustic Quartet')).toBeInTheDocument();
  });

  it('uses react-datepicker with an OK button and keeps the Add Event form open on backdrop clicks', async () => {
    const user = userEvent.setup();

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      if (String(input).includes('/events?includePast=true')) {
        return jsonResponse({ events: [] });
      }
      return jsonResponse({ error: 'Not found' }, 404);
    });

    render(<AdminPage />);
    await waitFor(() => {
      expect(screen.getByText(/no events created yet/i)).toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: /add event/i }));
    const dialog = screen.getByRole('dialog');
    expect(dialog).toHaveTextContent(/add event/i);

    const nameInput = screen.getByPlaceholderText(/chamber strings/i);
    await user.type(nameInput, 'Autumn Quartet');

    // Open react-datepicker calendar popup
    const dateInput = screen.getByPlaceholderText(/select date & time/i);
    await user.click(dateInput);

    const okBtn = screen.getByRole('button', { name: /^ok$/i });
    expect(okBtn).toBeInTheDocument();
    await user.click(okBtn);

    // Calendar closes while keeping entered form state intact
    expect(screen.queryByRole('button', { name: /^ok$/i })).not.toBeInTheDocument();
    expect((dateInput as HTMLInputElement).value).not.toBe('');

    // Clicking modal backdrop must NOT wipe/close the form
    await user.click(dialog);
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.getByPlaceholderText(/chamber strings/i)).toHaveValue('Autumn Quartet');
  });
});
