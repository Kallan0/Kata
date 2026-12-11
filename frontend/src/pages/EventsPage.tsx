import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Search, X } from 'lucide-react';
import { AlertBanner } from '../components/AlertBanner';
import { EventCard, getEventTimeStatus } from '../components/EventCard';
import { apiFetch, ApiError } from '../lib/api';
import { formatEventSchedule, formatPrice } from '../lib/format';
import type { BookingItem, EventItem } from '../types';

const CATEGORIES = ['Concert', 'Conference', 'Sports', 'Theatre'];

function getDateWindow(preset: string): { startDate?: string; endDate?: string } {
  if (!preset) return {};
  const now = new Date();
  const start = new Date(now);
  const end = new Date(now);

  if (preset === 'today') {
    start.setHours(0, 0, 0, 0);
    end.setHours(23, 59, 59, 999);
  } else if (preset === 'week') {
    end.setDate(end.getDate() + 7);
    end.setHours(23, 59, 59, 999);
  } else if (preset === 'month') {
    end.setMonth(end.getMonth() + 1);
    end.setHours(23, 59, 59, 999);
  } else {
    return {};
  }

  return {
    startDate: start.toISOString(),
    endDate: end.toISOString(),
  };
}

function getPriceWindow(preset: string): { minPrice?: string; maxPrice?: string } {
  if (preset === 'under-50') return { maxPrice: '50' };
  if (preset === '50-120') return { minPrice: '50', maxPrice: '120' };
  if (preset === 'over-120') return { minPrice: '120' };
  return {};
}

export function EventsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [tab, setTab] = useState<'upcoming' | 'past'>(
    searchParams.get('tab') === 'past' ? 'past' : 'upcoming',
  );

  const [queryInput, setQueryInput] = useState(searchParams.get('q') ?? '');
  const [category, setCategory] = useState(searchParams.get('category') ?? '');
  const [datePreset, setDatePreset] = useState(searchParams.get('date') ?? '');
  const [pricePreset, setPricePreset] = useState(searchParams.get('price') ?? '');

  const [events, setEvents] = useState<EventItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [banner, setBanner] = useState<string | null>(null);
  const [selectedEvent, setSelectedEvent] = useState<EventItem | null>(null);
  const [modalBooking, setModalBooking] = useState(false);

  // Sync debounced text search & filter selects to URL query parameters
  useEffect(() => {
    const timer = window.setTimeout(() => {
      const next = new URLSearchParams();
      if (tab === 'past') next.set('tab', 'past');
      if (queryInput.trim()) next.set('q', queryInput.trim());
      if (category) next.set('category', category);
      if (datePreset) next.set('date', datePreset);
      if (pricePreset) next.set('price', pricePreset);
      setSearchParams(next, { replace: true });
    }, 300);

    return () => window.clearTimeout(timer);
  }, [tab, queryInput, category, datePreset, pricePreset, setSearchParams]);

  const fetchEvents = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const query = new URLSearchParams();
      if (tab === 'past') query.set('includePast', 'true');

      const q = searchParams.get('q');
      const cat = searchParams.get('category');
      const dateVal = searchParams.get('date') ?? '';
      const priceVal = searchParams.get('price') ?? '';

      if (q) query.set('q', q);
      if (cat) query.set('category', cat);

      const { startDate, endDate } = getDateWindow(dateVal);
      if (startDate) query.set('startDate', startDate);
      if (endDate) query.set('endDate', endDate);

      const { minPrice, maxPrice } = getPriceWindow(priceVal);
      if (minPrice) query.set('minPrice', minPrice);
      if (maxPrice) query.set('maxPrice', maxPrice);

      const hasFilters = Boolean(q || cat || startDate || endDate || minPrice || maxPrice);
      const endpoint = hasFilters ? '/events/search' : '/events';
      const qs = query.toString();

      const data = await apiFetch<{ events: EventItem[] }>(`${endpoint}${qs ? `?${qs}` : ''}`);
      const now = Date.now();
      const filteredByTab =
        tab === 'past'
          ? data.events.filter((ev) => new Date(ev.dateTime).getTime() <= now)
          : data.events;

      setEvents(filteredByTab);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to load events.');
    } finally {
      setLoading(false);
    }
  }, [searchParams, tab]);

  useEffect(() => {
    fetchEvents();
  }, [fetchEvents]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && selectedEvent) {
        setSelectedEvent(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedEvent]);

  const handleBook = async (eventId: string, tickets: number) => {
    setError(null);
    setBanner(null);
    try {
      const data = await apiFetch<{ booking: BookingItem }>(`/events/${eventId}/book`, {
        method: 'POST',
        body: JSON.stringify({ tickets }),
      });
      setEvents((prev) =>
        prev.map((ev) =>
          ev.id === eventId ? { ...ev, seatsAvailable: ev.seatsAvailable - tickets } : ev,
        ),
      );
      setSelectedEvent((prev) =>
        prev && prev.id === eventId
          ? { ...prev, seatsAvailable: prev.seatsAvailable - tickets }
          : prev,
      );
      setBanner(
        `Confirmed ${tickets} ticket(s) for ${data.booking.event.name} (${formatPrice(data.booking.totalPrice)}).`,
      );
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Booking failed.');
    }
  };

  const handleModalBook = async () => {
    if (!selectedEvent) return;
    setModalBooking(true);
    try {
      await handleBook(selectedEvent.id, 1);
      setSelectedEvent(null);
    } finally {
      setModalBooking(false);
    }
  };

  const resetFilters = () => {
    setQueryInput('');
    setCategory('');
    setDatePreset('');
    setPricePreset('');
    setSearchParams(tab === 'past' ? { tab: 'past' } : {}, { replace: true });
  };

  const selectedStatus = selectedEvent ? getEventTimeStatus(selectedEvent.dateTime) : null;
  const selectedSoldOut = selectedEvent ? selectedEvent.seatsAvailable <= 0 : false;
  const selectedAvailable = Boolean(selectedEvent && !selectedStatus?.isPast && !selectedSoldOut);

  return (
    <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-2xl px-lg py-3xl md:px-2xl">
      {/* Header & iOS Segmented Control */}
      <section className="flex flex-col justify-between gap-lg sm:flex-row sm:items-center">
        <h1 className="font-title text-page-title text-ink">Explore Events</h1>

        <div
          role="tablist"
          aria-label="Event timeframe"
          className="inline-flex items-center self-start rounded-pill bg-neutral-soft p-xs sm:self-auto"
        >
          <button
            role="tab"
            aria-selected={tab === 'upcoming'}
            type="button"
            onClick={() => setTab('upcoming')}
            className={
              tab === 'upcoming'
                ? 'rounded-pill bg-surface px-lg py-sm font-label text-meta text-ink shadow-sm transition-all duration-stepper ease-stepper focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-burgundy'
                : 'rounded-pill px-lg py-sm font-label text-meta text-ink transition-all duration-stepper ease-stepper focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-burgundy'
            }
          >
            Upcoming
          </button>
          <button
            role="tab"
            aria-selected={tab === 'past'}
            type="button"
            onClick={() => setTab('past')}
            className={
              tab === 'past'
                ? 'rounded-pill bg-surface px-lg py-sm font-label text-meta text-ink shadow-sm transition-all duration-stepper ease-stepper focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-burgundy'
                : 'rounded-pill px-lg py-sm font-label text-meta text-ink transition-all duration-stepper ease-stepper focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-burgundy'
            }
          >
            Past Events
          </button>
        </div>
      </section>

      {/* Search & Filter Bar */}
      <section
        aria-label="Search and filters"
        className="flex flex-col items-stretch gap-md lg:flex-row lg:items-center"
      >
        <label className="relative flex flex-1 items-center">
          <span className="sr-only">Search events, venues</span>
          <Search
            className="pointer-events-none absolute left-4 h-4 w-4 text-muted"
            aria-hidden="true"
          />
          <input
            type="search"
            value={queryInput}
            onChange={(e) => setQueryInput(e.target.value)}
            placeholder="Search events, venues..."
            className="min-h-10 w-full rounded-pill border border-border bg-surface py-sm pl-10 pr-lg font-body text-body-sm text-ink shadow-sm placeholder:text-muted focus:border-burgundy focus:outline-none focus:ring-2 focus:ring-burgundy"
          />
        </label>

        <div className="grid grid-cols-1 items-center gap-sm sm:grid-cols-3 lg:flex">
          <label className="sr-only" htmlFor="filter-category">
            Category
          </label>
          <select
            id="filter-category"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="min-h-10 rounded-pill border border-border bg-surface px-lg py-sm font-body text-body-sm text-ink shadow-sm focus:border-burgundy focus:outline-none focus:ring-2 focus:ring-burgundy"
          >
            <option value="">All Categories</option>
            {CATEGORIES.map((cat) => (
              <option key={cat} value={cat.toLowerCase()}>
                {cat}
              </option>
            ))}
          </select>

          <label className="sr-only" htmlFor="filter-date">
            Date Range
          </label>
          <select
            id="filter-date"
            value={datePreset}
            onChange={(e) => setDatePreset(e.target.value)}
            className="min-h-10 rounded-pill border border-border bg-surface px-lg py-sm font-body text-body-sm text-ink shadow-sm focus:border-burgundy focus:outline-none focus:ring-2 focus:ring-burgundy"
          >
            <option value="">Any Date</option>
            <option value="today">Today</option>
            <option value="week">This Week</option>
            <option value="month">This Month</option>
          </select>

          <label className="sr-only" htmlFor="filter-price">
            Price Range
          </label>
          <select
            id="filter-price"
            value={pricePreset}
            onChange={(e) => setPricePreset(e.target.value)}
            className="min-h-10 rounded-pill border border-border bg-surface px-lg py-sm font-body text-body-sm text-ink shadow-sm focus:border-burgundy focus:outline-none focus:ring-2 focus:ring-burgundy"
          >
            <option value="">Any Price</option>
            <option value="under-50">Under $50</option>
            <option value="50-120">$50 – $120</option>
            <option value="over-120">Over $120</option>
          </select>

          <button
            type="button"
            onClick={resetFilters}
            className="rounded-pill px-md py-sm text-left font-label text-meta text-burgundy transition-colors duration-stepper ease-stepper hover:text-burgundy-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-burgundy lg:text-center"
          >
            Reset
          </button>
        </div>
      </section>

      {banner && (
        <AlertBanner
          variant="success"
          message={banner}
          action={
            <Link to="/bookings" className="font-semibold underline hover:opacity-80">
              View My Bookings
            </Link>
          }
        />
      )}

      {error && <AlertBanner variant="error" message={error} />}

      {loading ? (
        <div className="grid grid-cols-1 gap-xl md:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className="h-64 animate-pulse rounded-card border border-border bg-surface/60"
            />
          ))}
        </div>
      ) : events.length === 0 ? (
        <div className="rounded-card border border-border bg-surface p-3xl text-center shadow-sm">
          <p className="font-title text-card-title text-ink">No events found</p>
          <p className="mt-xs font-body text-body-sm text-muted">
            Try adjusting your search or filter selections.
          </p>
        </div>
      ) : (
        <section
          role="tabpanel"
          className="grid grid-cols-1 items-stretch gap-xl md:grid-cols-2 lg:grid-cols-3"
        >
          {events.map((event) => (
            <EventCard
              key={event.id}
              event={event}
              onBook={handleBook}
              onSelect={setSelectedEvent}
            />
          ))}
        </section>
      )}

      {/* Event Details Overlay Modal */}
      {selectedEvent && selectedStatus && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="detail-modal-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setSelectedEvent(null);
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-ink/30 p-lg backdrop-blur-sm"
        >
          <div className="animate-modal-in flex w-full max-w-lg flex-col gap-xl rounded-card border border-border bg-surface p-2xl shadow-xl">
            <div className="flex items-start justify-between gap-md">
              <div className="flex flex-col gap-xs">
                <div className="flex items-center gap-sm">
                  <span className="font-label text-label-xs capitalize text-muted">
                    {selectedEvent.category}
                  </span>
                  <span
                    className={`inline-flex items-center rounded-pill px-md py-xs font-label text-label-xs ${
                      selectedStatus.isUrgent
                        ? 'bg-burgundy-soft text-burgundy'
                        : 'bg-neutral-soft text-ink'
                    }`}
                  >
                    {selectedStatus.badgeText ??
                      (selectedSoldOut ? 'Sold Out' : 'Upcoming')}
                  </span>
                </div>
                <h2 id="detail-modal-title" className="font-title text-page-title text-ink">
                  {selectedEvent.name}
                </h2>
              </div>
              <button
                type="button"
                aria-label="Close event details"
                onClick={() => setSelectedEvent(null)}
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-pill bg-neutral-soft text-ink transition-colors duration-stepper ease-stepper hover:bg-border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-burgundy"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="flex flex-col gap-md rounded-input border border-border bg-canvas p-lg">
              <div className="flex items-center justify-between gap-md">
                <span className="font-meta text-meta text-muted">Event Code</span>
                <span className="font-body text-body-sm font-medium text-ink">
                  {selectedEvent.eventCode}
                </span>
              </div>
              <div className="flex items-center justify-between gap-md">
                <span className="font-meta text-meta text-muted">Date &amp; Time</span>
                <span className="font-body text-body-sm font-medium tabular-nums text-ink">
                  {formatEventSchedule(selectedEvent.dateTime)}
                </span>
              </div>
              <div className="flex items-center justify-between gap-md">
                <span className="font-meta text-meta text-muted">Venue</span>
                <span className="text-right font-body text-body-sm font-medium text-ink">
                  {selectedEvent.venue}
                </span>
              </div>
              <div className="flex items-center justify-between gap-md border-t border-border pt-sm">
                <span className="font-meta text-meta text-muted">Availability</span>
                <span className="font-body text-body-sm font-semibold tabular-nums text-ink">
                  {selectedStatus.isPast
                    ? `Closed · ${formatPrice(selectedEvent.ticketPrice)}`
                    : selectedSoldOut
                      ? `Sold Out · ${formatPrice(selectedEvent.ticketPrice)}`
                      : `${selectedEvent.seatsAvailable} seats left · ${formatPrice(selectedEvent.ticketPrice)}`}
                </span>
              </div>
            </div>

            <div className="flex items-center justify-end gap-sm">
              <button
                type="button"
                onClick={() => setSelectedEvent(null)}
                className="min-h-10 rounded-pill bg-neutral-soft px-lg py-sm font-label text-meta text-ink transition-colors duration-stepper ease-stepper hover:bg-border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-burgundy"
              >
                Close
              </button>
              <button
                type="button"
                disabled={!selectedAvailable || modalBooking}
                onClick={handleModalBook}
                className={
                  selectedAvailable
                    ? 'min-h-10 rounded-pill bg-burgundy px-xl py-sm font-label text-meta tabular-nums text-on-accent transition-colors duration-stepper ease-stepper hover:bg-burgundy-hover disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-burgundy focus-visible:ring-offset-2'
                    : 'min-h-10 cursor-not-allowed rounded-pill bg-neutral-soft px-xl py-sm font-label text-meta text-ink'
                }
              >
                {modalBooking
                  ? 'Booking...'
                  : selectedAvailable
                    ? `Book · ${formatPrice(selectedEvent.ticketPrice)}`
                    : selectedStatus.isPast
                      ? 'Event has started'
                      : 'Sold Out'}
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
