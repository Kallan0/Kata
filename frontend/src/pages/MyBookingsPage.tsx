import { useCallback, useEffect, useState } from 'react';
import { AlertBanner } from '../components/AlertBanner';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { apiFetch, ApiError } from '../lib/api';
import { formatEventSchedule, formatPrice, formatShortDate } from '../lib/format';
import type { BookingItem } from '../types';

export function MyBookingsPage() {
  const [bookings, setBookings] = useState<BookingItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [banner, setBanner] = useState<string | null>(null);
  const [cancellingId, setCancellingId] = useState<string | null>(null);
  const [confirmTarget, setConfirmTarget] = useState<BookingItem | null>(null);

  const loadBookings = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await apiFetch<{ bookings: BookingItem[] }>('/bookings/me');
      setBookings(data.bookings);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to load bookings.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadBookings();
  }, [loadBookings]);

  const handleConfirmCancel = async () => {
    if (!confirmTarget) return;
    const bookingId = confirmTarget.id;
    setCancellingId(bookingId);
    setError(null);
    setBanner(null);
    try {
      const data = await apiFetch<{ booking: BookingItem }>(`/bookings/${bookingId}/cancel`, {
        method: 'POST',
      });
      setBookings((prev) => prev.map((b) => (b.id === bookingId ? data.booking : b)));
      setBanner(`Cancelled booking for "${data.booking.event.name}".`);
      setConfirmTarget(null);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to cancel booking.');
      setConfirmTarget(null);
    } finally {
      setCancellingId(null);
    }
  };

  return (
    <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col gap-6 px-4 py-8 md:px-6">
      <section className="flex flex-col gap-1">
        <h1 className="font-title text-page-title text-ink">My Bookings</h1>
        <p className="font-body text-body text-muted">Your reserved tickets and past attendance.</p>
      </section>

      {banner && (
        <AlertBanner variant="success" message={banner} onDismiss={() => setBanner(null)} />
      )}
      {error && (
        <AlertBanner variant="error" message={error} onDismiss={() => setError(null)} />
      )}

      {loading ? (
        <div className="flex flex-col gap-4">
          {[1, 2].map((n) => (
            <div
              key={n}
              className="h-28 animate-pulse rounded-card border border-border bg-surface/60"
            />
          ))}
        </div>
      ) : bookings.length === 0 ? (
        <div className="rounded-card border border-border bg-surface p-8 text-center shadow-sm">
          <p className="font-title text-card-title text-ink">No bookings yet</p>
          <p className="mt-1 font-body text-body-sm text-muted">
            Reserve tickets from Explore Events to see them here.
          </p>
        </div>
      ) : (
        <section aria-label="Booking history" className="flex flex-col gap-4">
          {bookings.map((booking) => {
            const eventStarted = new Date(booking.event.dateTime).getTime() <= Date.now();
            const canCancel = booking.status === 'CONFIRMED' && !eventStarted;
            const isConfirmed = booking.status === 'CONFIRMED';

            return (
              <article
                key={booking.id}
                className="flex flex-col justify-between gap-4 rounded-card border border-border bg-surface p-6 shadow-sm transition-shadow duration-stepper ease-stepper hover:shadow-md sm:flex-row sm:items-center"
              >
                <div className="flex flex-col gap-1">
                  <div className="flex items-center gap-2">
                    <span
                      className={`inline-flex items-center rounded-pill px-3 py-1 font-label text-label-xs ${
                        isConfirmed
                          ? 'bg-green-soft text-green-ink'
                          : 'bg-neutral-soft text-ink'
                      }`}
                    >
                      {booking.status}
                    </span>
                    <span className="font-meta text-meta tabular-nums text-muted">
                      Booked {formatShortDate(booking.bookedAt)}
                    </span>
                  </div>

                  <h2 className="font-title text-card-title text-ink">{booking.event.name}</h2>

                  <p className="font-body text-body-sm tabular-nums text-muted">
                    {formatEventSchedule(booking.event.dateTime)} · {booking.tickets}{' '}
                    {booking.tickets === 1 ? 'ticket' : 'tickets'} ·{' '}
                    {formatPrice(booking.totalPrice)} {isConfirmed ? 'paid' : 'refunded'}
                  </p>
                </div>

                {canCancel && (
                  <button
                    type="button"
                    disabled={cancellingId === booking.id}
                    onClick={() => setConfirmTarget(booking)}
                    className="min-h-10 self-start rounded-pill bg-red-600 px-4 py-2 font-label text-meta text-on-accent transition-colors duration-stepper ease-stepper hover:bg-red-700 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-600 focus-visible:ring-offset-2 sm:self-center"
                  >
                    {cancellingId === booking.id ? 'Cancelling...' : 'Cancel Booking'}
                  </button>
                )}
              </article>
            );
          })}
        </section>
      )}

      <ConfirmDialog
        open={Boolean(confirmTarget)}
        title="Cancel Booking?"
        description="This will release your seats and mark this reservation as cancelled."
        cancelLabel="Keep Booking"
        confirmLabel="Confirm Cancellation"
        confirmingLabel="Cancelling..."
        busy={Boolean(cancellingId)}
        onCancel={() => setConfirmTarget(null)}
        onConfirm={handleConfirmCancel}
      >
        {confirmTarget && (
          <div className="flex flex-col gap-2 rounded-input border border-border bg-canvas p-4">
            <div className="flex items-center justify-between gap-3">
              <span className="font-meta text-meta text-muted">Event</span>
              <span className="text-right font-body text-body-sm font-semibold text-ink">
                {confirmTarget.event.name}
              </span>
            </div>
            <div className="flex items-center justify-between gap-3">
              <span className="font-meta text-meta text-muted">Tickets</span>
              <span className="font-body text-body-sm tabular-nums text-ink">
                {confirmTarget.tickets}{' '}
                {confirmTarget.tickets === 1 ? 'ticket' : 'tickets'}
              </span>
            </div>
            <div className="flex items-center justify-between gap-3 border-t border-border pt-2">
              <span className="font-meta text-meta text-muted">Total Paid</span>
              <span className="font-body text-body-sm font-semibold tabular-nums text-ink">
                {formatPrice(confirmTarget.totalPrice)}
              </span>
            </div>
          </div>
        )}
      </ConfirmDialog>
    </main>
  );
}
