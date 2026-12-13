import { FormEvent, useCallback, useEffect, useMemo, useState } from 'react';
import { X } from 'lucide-react';
import { AlertBanner } from '../components/AlertBanner';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { EventDateTimePicker } from '../components/EventDateTimePicker';
import { apiFetch, ApiError } from '../lib/api';
import { formatPrice, formatShortDate } from '../lib/format';
import type { EventItem } from '../types';

interface EventFormState {
  eventCode: string;
  name: string;
  venue: string;
  category: string;
  dateTime: Date | null;
  ticketPrice: string;
  seatsAvailable: string;
}

const INITIAL_FORM: EventFormState = {
  eventCode: '',
  name: '',
  venue: '',
  category: 'concert',
  dateTime: null,
  ticketPrice: '',
  seatsAvailable: '',
};

export function AdminPage() {
  const [events, setEvents] = useState<EventItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [originalDateTime, setOriginalDateTime] = useState<Date | null>(null);
  const [form, setForm] = useState<EventFormState>(INITIAL_FORM);

  const [seatTarget, setSeatTarget] = useState<EventItem | null>(null);
  const [seatAmount, setSeatAmount] = useState('25');
  const [deleteTarget, setDeleteTarget] = useState<EventItem | null>(null);
  const [deleting, setDeleting] = useState(false);

  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [modalError, setModalError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const loadEvents = useCallback(async () => {
    setLoading(true);
    try {
      const data = await apiFetch<{ events: EventItem[] }>('/events?includePast=true');
      setEvents(data.events);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to load events.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadEvents();
  }, [loadEvents]);

  const openCreateModal = () => {
    setEditingId(null);
    setOriginalDateTime(null);
    setForm(INITIAL_FORM);
    setModalError(null);
    setModalOpen(true);
  };

  const openEditModal = (event: EventItem) => {
    const parsedDate = new Date(event.dateTime);
    setEditingId(event.id);
    setOriginalDateTime(parsedDate);
    setForm({
      eventCode: event.eventCode,
      name: event.name,
      venue: event.venue,
      category: event.category.toLowerCase(),
      dateTime: parsedDate,
      ticketPrice: String(event.ticketPrice),
      seatsAvailable: String(event.seatsAvailable),
    });
    setModalError(null);
    setModalOpen(true);
  };

  const pickerMinDate = useMemo(() => {
    if (!modalOpen) return undefined;
    if (editingId && originalDateTime && originalDateTime.getTime() <= Date.now()) {
      return undefined;
    }
    return new Date();
  }, [modalOpen, editingId, originalDateTime]);

  const closeModal = () => {
    setModalOpen(false);
    setEditingId(null);
    setOriginalDateTime(null);
    setModalError(null);
  };

  const handleSaveEvent = async (e: FormEvent) => {
    e.preventDefault();
    setModalError(null);
    setError(null);
    setMessage(null);

    if (!form.dateTime) {
      setModalError('Please select a date and time.');
      return;
    }

    const isPastDate = form.dateTime.getTime() <= Date.now();
    const dateChanged = !originalDateTime || form.dateTime.getTime() !== originalDateTime.getTime();
    if ((!editingId || dateChanged) && isPastDate) {
      setModalError('Event date and time must be in the future.');
      return;
    }

    setSubmitting(true);

    const payload = {
      eventCode: form.eventCode.trim(),
      name: form.name.trim(),
      venue: form.venue.trim(),
      category: form.category.trim(),
      dateTime: form.dateTime.toISOString(),
      ticketPrice: Number(form.ticketPrice),
      seatsAvailable: Number(form.seatsAvailable),
    };

    try {
      if (editingId) {
        await apiFetch<{ event: EventItem }>(`/events/${editingId}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
        setMessage(`Updated event "${payload.name}".`);
      } else {
        await apiFetch<{ event: EventItem }>('/events', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        setMessage(`Created event "${payload.name}".`);
      }
      closeModal();
      await loadEvents();
    } catch (err) {
      setModalError(err instanceof ApiError ? err.message : 'Unable to save event.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleAddSeatsSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!seatTarget) return;
    const seats = Number(seatAmount);
    if (!Number.isInteger(seats) || seats < 1) {
      setModalError('Enter a whole number of seats (>= 1).');
      return;
    }

    setSubmitting(true);
    setModalError(null);
    setError(null);
    setMessage(null);
    try {
      const data = await apiFetch<{ event: EventItem }>(`/events/${seatTarget.id}/add-seats`, {
        method: 'POST',
        body: JSON.stringify({ seats }),
      });
      setEvents((prev) => prev.map((ev) => (ev.id === seatTarget.id ? data.event : ev)));
      setMessage(`Added ${seats} seats to "${data.event.name}".`);
      setSeatTarget(null);
    } catch (err) {
      setModalError(err instanceof ApiError ? err.message : 'Failed to add seats.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    const { id, name } = deleteTarget;
    setDeleting(true);
    setError(null);
    setMessage(null);
    try {
      await apiFetch(`/events/${id}`, { method: 'DELETE' });
      setEvents((prev) => prev.filter((ev) => ev.id !== id));
      setMessage(`Deleted "${name}".`);
      setDeleteTarget(null);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to delete event.');
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 px-4 py-8 md:px-6">
      <section className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div className="flex flex-col gap-1">
          <h1 className="font-title text-page-title text-ink">Admin Dashboard</h1>
          <p className="font-body text-body text-muted">
            Manage event listings, pricing, and seat capacity.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex min-h-10 items-center justify-center gap-2 self-start rounded-pill bg-burgundy px-5 py-2 font-label text-meta text-on-accent transition-colors duration-stepper ease-stepper hover:bg-burgundy-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-burgundy focus-visible:ring-offset-2 sm:self-auto"
        >
          Add Event
        </button>
      </section>

      {message && (
        <AlertBanner variant="success" message={message} onDismiss={() => setMessage(null)} />
      )}
      {error && (
        <AlertBanner variant="error" message={error} onDismiss={() => setError(null)} />
      )}

      <section
        aria-label="Events table"
        className="overflow-x-auto rounded-card border border-border bg-surface shadow-sm"
      >
        <table className="w-full border-collapse text-left">
          <thead className="border-b border-border">
            <tr>
              <th scope="col" className="px-5 py-4 font-label text-label-xs text-muted">
                Event
              </th>
              <th scope="col" className="px-5 py-4 font-label text-label-xs text-muted">
                Category
              </th>
              <th scope="col" className="px-5 py-4 font-label text-label-xs text-muted">
                Date
              </th>
              <th
                scope="col"
                className="px-5 py-4 text-right font-label text-label-xs text-muted"
              >
                Price
              </th>
              <th
                scope="col"
                className="px-5 py-4 text-right font-label text-label-xs text-muted"
              >
                Seats
              </th>
              <th
                scope="col"
                className="px-5 py-4 text-right font-label text-label-xs text-muted"
              >
                Actions
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {loading ? (
              <tr>
                <td colSpan={6} className="px-5 py-6 text-center font-body text-body-sm text-muted">
                  Loading events...
                </td>
              </tr>
            ) : events.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-5 py-6 text-center font-body text-body-sm text-muted">
                  No events created yet.
                </td>
              </tr>
            ) : (
              events.map((ev) => (
                <tr
                  key={ev.id}
                  className="transition-colors duration-stepper ease-stepper hover:bg-canvas"
                >
                  <td className="px-5 py-4">
                    <div className="flex flex-col">
                      <span className="font-body text-body-sm font-semibold text-ink">
                        {ev.name}
                      </span>
                      <span className="font-meta text-meta text-muted">
                        {ev.venue} · {ev.eventCode}
                      </span>
                    </div>
                  </td>
                  <td className="px-5 py-4">
                    <span className="rounded-pill bg-neutral-soft px-3 py-1 font-label text-label-xs capitalize text-ink">
                      {ev.category}
                    </span>
                  </td>
                  <td className="px-5 py-4 font-body text-body-sm tabular-nums text-muted">
                    {formatShortDate(ev.dateTime)}
                  </td>
                  <td className="px-5 py-4 text-right font-body text-body-sm tabular-nums text-ink">
                    {formatPrice(ev.ticketPrice)}
                  </td>
                  <td
                    className={`px-5 py-4 text-right font-body text-body-sm tabular-nums ${
                      ev.seatsAvailable === 0 ? 'text-muted' : 'text-ink'
                    }`}
                  >
                    {ev.seatsAvailable}
                  </td>
                  <td className="px-5 py-4">
                    <div className="flex items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setSeatTarget(ev);
                          setSeatAmount('25');
                          setModalError(null);
                        }}
                        className="rounded-pill bg-neutral-soft px-3 py-1 font-label text-label-xs text-ink transition-colors duration-stepper ease-stepper hover:bg-border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-burgundy"
                      >
                        + Add Seats
                      </button>
                      <button
                        type="button"
                        onClick={() => openEditModal(ev)}
                        className="rounded-pill border border-border bg-surface px-3 py-1 font-label text-label-xs text-ink transition-colors duration-stepper ease-stepper hover:bg-canvas focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-burgundy"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(ev)}
                        className="rounded-pill bg-black px-3 py-1 font-label text-label-xs text-on-accent transition-colors duration-stepper ease-stepper hover:bg-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black focus-visible:ring-offset-2"
                      >
                        Delete
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </section>

      {modalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="ios-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-ink/25 p-4 backdrop-blur-sm"
        >
          <div className="animate-modal-in flex w-full max-w-md flex-col gap-5 rounded-card border border-border bg-surface p-6 shadow-xl">
            <div className="flex items-center justify-between">
              <h2 id="ios-modal-title" className="font-title text-card-title text-ink">
                {editingId ? 'Edit Event' : 'Add Event'}
              </h2>
              <button
                type="button"
                aria-label="Close modal"
                onClick={closeModal}
                className="inline-flex h-8 w-8 items-center justify-center rounded-pill bg-neutral-soft text-muted transition-colors duration-stepper ease-stepper hover:text-ink"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            {modalError && (
              <AlertBanner
                variant="error"
                message={modalError}
                onDismiss={() => setModalError(null)}
              />
            )}

            <form onSubmit={handleSaveEvent} className="flex flex-col gap-3">
              <div className="grid grid-cols-2 gap-3">
                <label className="flex flex-col gap-1">
                  <span className="font-label text-label-xs text-muted">Event Code</span>
                  <input
                    type="text"
                    required
                    value={form.eventCode}
                    onChange={(e) => setForm({ ...form, eventCode: e.target.value })}
                    placeholder="CONC-2026-010"
                    className="min-h-10 w-full rounded-input border border-border bg-canvas px-3 py-2 font-body text-body-sm text-ink focus:border-burgundy focus:outline-none focus:ring-2 focus:ring-burgundy"
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="font-label text-label-xs text-muted">Category</span>
                  <select
                    value={form.category}
                    onChange={(e) => setForm({ ...form, category: e.target.value })}
                    className="min-h-10 w-full rounded-input border border-border bg-canvas px-3 py-2 font-body text-body-sm text-ink focus:border-burgundy focus:outline-none focus:ring-2 focus:ring-burgundy"
                  >
                    <option value="concert">Concert</option>
                    <option value="conference">Conference</option>
                    <option value="sports">Sports</option>
                    <option value="theatre">Theatre</option>
                  </select>
                </label>
              </div>

              <label className="flex flex-col gap-1">
                <span className="font-label text-label-xs text-muted">Event Name</span>
                <input
                  type="text"
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="Chamber Strings"
                  className="min-h-10 w-full rounded-input border border-border bg-canvas px-3 py-2 font-body text-body-sm text-ink focus:border-burgundy focus:outline-none focus:ring-2 focus:ring-burgundy"
                />
              </label>

              <label className="flex flex-col gap-1">
                <span className="font-label text-label-xs text-muted">Venue</span>
                <input
                  type="text"
                  required
                  value={form.venue}
                  onChange={(e) => setForm({ ...form, venue: e.target.value })}
                  placeholder="Grace Cathedral, San Francisco"
                  className="min-h-10 w-full rounded-input border border-border bg-canvas px-3 py-2 font-body text-body-sm text-ink focus:border-burgundy focus:outline-none focus:ring-2 focus:ring-burgundy"
                />
              </label>

              <div className="flex flex-col gap-1">
                <label htmlFor="event-datetime" className="font-label text-label-xs text-muted">
                  Date &amp; Time
                </label>
                <EventDateTimePicker
                  id="event-datetime"
                  value={form.dateTime}
                  minDate={pickerMinDate}
                  onChange={(date) => setForm({ ...form, dateTime: date })}
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <label className="flex flex-col gap-1">
                  <span className="font-label text-label-xs text-muted">Price ($)</span>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    required
                    value={form.ticketPrice}
                    onChange={(e) => setForm({ ...form, ticketPrice: e.target.value })}
                    placeholder="65"
                    className="min-h-10 w-full rounded-input border border-border bg-canvas px-3 py-2 font-body text-body-sm tabular-nums text-ink focus:border-burgundy focus:outline-none focus:ring-2 focus:ring-burgundy"
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="font-label text-label-xs text-muted">Seats Available</span>
                  <input
                    type="number"
                    min="0"
                    step="1"
                    required
                    value={form.seatsAvailable}
                    onChange={(e) => setForm({ ...form, seatsAvailable: e.target.value })}
                    placeholder="120"
                    className="min-h-10 w-full rounded-input border border-border bg-canvas px-3 py-2 font-body text-body-sm tabular-nums text-ink focus:border-burgundy focus:outline-none focus:ring-2 focus:ring-burgundy"
                  />
                </label>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={closeModal}
                  className="min-h-10 rounded-pill bg-neutral-soft px-4 py-2 font-label text-meta text-ink transition-colors duration-stepper ease-stepper hover:bg-border"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="min-h-10 rounded-pill bg-burgundy px-5 py-2 font-label text-meta text-on-accent transition-colors duration-stepper ease-stepper hover:bg-burgundy-hover disabled:opacity-50"
                >
                  {submitting ? 'Saving...' : 'Save Event'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {seatTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="add-seats-modal-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setSeatTarget(null);
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-ink/25 p-4 backdrop-blur-sm"
        >
          <div className="animate-modal-in flex w-full max-w-sm flex-col gap-5 rounded-card border border-border bg-surface p-6 shadow-xl">
            <div className="flex items-center justify-between">
              <h2 id="add-seats-modal-title" className="font-title text-card-title text-ink">
                Add Seats
              </h2>
              <button
                type="button"
                aria-label="Close add seats modal"
                onClick={() => setSeatTarget(null)}
                className="inline-flex h-8 w-8 items-center justify-center rounded-pill bg-neutral-soft text-muted hover:text-ink"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <p className="font-body text-body-sm text-muted">
              Add capacity to <span className="font-medium text-ink">{seatTarget.name}</span>{' '}
              (currently {seatTarget.seatsAvailable} seats).
            </p>

            {modalError && (
              <AlertBanner
                variant="error"
                message={modalError}
                onDismiss={() => setModalError(null)}
              />
            )}

            <form onSubmit={handleAddSeatsSubmit} className="flex flex-col gap-4">
              <label className="flex flex-col gap-1">
                <span className="font-label text-label-xs text-muted">Seats to Add</span>
                <input
                  type="number"
                  min="1"
                  step="1"
                  required
                  value={seatAmount}
                  onChange={(e) => setSeatAmount(e.target.value)}
                  className="min-h-10 w-full rounded-input border border-border bg-canvas px-3 py-2 font-body text-body-sm tabular-nums text-ink focus:border-burgundy focus:outline-none focus:ring-2 focus:ring-burgundy"
                />
              </label>

              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setSeatTarget(null)}
                  className="min-h-10 rounded-pill bg-neutral-soft px-4 py-2 font-label text-meta text-ink hover:bg-border"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="min-h-10 rounded-pill bg-burgundy px-5 py-2 font-label text-meta text-on-accent hover:bg-burgundy-hover disabled:opacity-50"
                >
                  {submitting ? 'Adding...' : 'Confirm'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Event?"
        description="This permanently removes the event listing. Events with existing bookings cannot be deleted."
        cancelLabel="Keep Event"
        confirmLabel="Confirm Delete"
        confirmingLabel="Deleting..."
        confirmVariant="black"
        busy={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
      >
        {deleteTarget && (
          <div className="flex flex-col gap-2 rounded-input border border-border bg-canvas p-4">
            <div className="flex items-center justify-between gap-3">
              <span className="font-meta text-meta text-muted">Event</span>
              <span className="text-right font-body text-body-sm font-semibold text-ink">
                {deleteTarget.name}
              </span>
            </div>
            <div className="flex items-center justify-between gap-3">
              <span className="font-meta text-meta text-muted">Code</span>
              <span className="font-body text-body-sm text-ink">{deleteTarget.eventCode}</span>
            </div>
            <div className="flex items-center justify-between gap-3">
              <span className="font-meta text-meta text-muted">Venue</span>
              <span className="text-right font-body text-body-sm text-ink">
                {deleteTarget.venue}
              </span>
            </div>
          </div>
        )}
      </ConfirmDialog>
    </main>
  );
}
