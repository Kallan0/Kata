import { useCallback, useEffect, useState } from 'react';
import { AlertBanner } from '../components/AlertBanner';
import { apiFetch, ApiError } from '../lib/api';
import { formatEventSchedule, formatPrice, formatShortDate } from '../lib/format';
import type { BookingItem } from '../types';

export function MyBookingsPage() {
  const [bookings, setBookings] = useState<BookingItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [banner, setBanner] = useState<string | null>(null);
  const [cancellingId, setCancellingId] = useState<string | null>(null);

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

  const handleCancel = async (bookingId: string) => {
    setCancellingId(bookingId);
    setError(null);
    setBanner(null);
    try {
      const data = await apiFetch<{ booking: BookingItem }>(`/bookings/${bookingId}/cancel`, {
        method: 'POST',
      });
      setBookings((prev) => prev.map((b) => (b.id === bookingId ? data.booking : b)));
      setBanner(`Cancelled booking for "${data.booking.event.name}".`);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to cancel booking.');
    } finally {
      setCancellingId(null);
    }
  };

  return (
    <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col gap-2xl px-lg py-3xl md:px-2xl">
      <section className="flex flex-col gap-xs">
        <h1 className="font-title text-page-title text-ink">My Bookings</h1>
        <p className="font-body text-body text-muted">Your reserved tickets and past attendance.</p>
      </section>

      {banner && <AlertBanner variant="success" message={banner} />}
      {error && <AlertBanner variant="error" message={error} />}

      {loading ? (
        <div className="flex flex-col gap-lg">
          {[1, 2].map((n) => (
            <div
              key={n}
              className="h-28 animate-pulse rounded-card border border-border bg-surface/60"
            />
          ))}
        </div>
      ) : bookings.length === 0 ? (
        <div className="rounded-card border border-border bg-surface p-3xl text-center shadow-sm">
          <p className="font-title text-card-title text-ink">No bookings yet</p>
          <p className="mt-xs font-body text-body-sm text-muted">
            Reserve tickets from Explore Events to see them here.
          </p>
        </div>
      ) : (
        <section aria-label="Booking history" className="flex flex-col gap-lg">
          {bookings.map((booking) => {
            const eventStarted = new Date(booking.event.dateTime).getTime() <= Date.now();
            const canCancel = booking.status === 'CONFIRMED' && !eventStarted;
            const isConfirmed = booking.status === 'CONFIRMED';

            return (
              <article
                key={booking.id}
                className="flex flex-col justify-between gap-lg rounded-card border border-border bg-surface p-2xl shadow-sm transition-shadow duration-stepper ease-stepper hover:shadow-md sm:flex-row sm:items-center"
              >
                <div className="flex flex-col gap-xs">
                  <div className="flex items-center gap-sm">
                    <span
                      className={`inline-flex items-center rounded-pill px-md py-xs font-label text-label-xs ${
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
                    onClick={() => handleCancel(booking.id)}
                    className="min-h-10 self-start rounded-pill border border-border bg-surface px-lg py-sm font-label text-meta text-ink transition-colors duration-stepper ease-stepper hover:bg-canvas disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-burgundy sm:self-center"
                  >
                    {cancellingId === booking.id ? 'Cancelling...' : 'Cancel Booking'}
                  </button>
                )}
              </article>
            );
          })}
        </section>
      )}
    </main>
  );
}
