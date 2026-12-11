import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { RotateCcw, Search } from 'lucide-react';
import { EventCard } from '../components/EventCard';
import { apiFetch, ApiError } from '../lib/api';
import type { BookingItem, EventItem } from '../types';

const CATEGORIES = ['concert', 'conference', 'sports', 'theatre'];

export function EventsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [tab, setTab] = useState<'upcoming' | 'past'>(
    searchParams.get('tab') === 'past' ? 'past' : 'upcoming',
  );

  const [nameInput, setNameInput] = useState(searchParams.get('name') ?? '');
  const [venueInput, setVenueInput] = useState(searchParams.get('venue') ?? '');
  const [category, setCategory] = useState(searchParams.get('category') ?? '');
  const [startDate, setStartDate] = useState(searchParams.get('startDate') ?? '');
  const [endDate, setEndDate] = useState(searchParams.get('endDate') ?? '');
  const [minPrice, setMinPrice] = useState(searchParams.get('minPrice') ?? '');
  const [maxPrice, setMaxPrice] = useState(searchParams.get('maxPrice') ?? '');

  const [events, setEvents] = useState<EventItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [banner, setBanner] = useState<string | null>(null);

  // Sync debounced text/filter state to URL query parameters
  useEffect(() => {
    const timer = window.setTimeout(() => {
      const next = new URLSearchParams();
      if (tab === 'past') next.set('tab', 'past');
      if (nameInput.trim()) next.set('name', nameInput.trim());
      if (venueInput.trim()) next.set('venue', venueInput.trim());
      if (category) next.set('category', category);
      if (startDate) next.set('startDate', startDate);
      if (endDate) next.set('endDate', endDate);
      if (minPrice) next.set('minPrice', minPrice);
      if (maxPrice) next.set('maxPrice', maxPrice);
      setSearchParams(next, { replace: true });
    }, 300);

    return () => window.clearTimeout(timer);
  }, [tab, nameInput, venueInput, category, startDate, endDate, minPrice, maxPrice, setSearchParams]);

  const fetchEvents = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const query = new URLSearchParams();
      if (tab === 'past') query.set('includePast', 'true');

      const name = searchParams.get('name');
      const venue = searchParams.get('venue');
      const cat = searchParams.get('category');
      const start = searchParams.get('startDate');
      const end = searchParams.get('endDate');
      const min = searchParams.get('minPrice');
      const max = searchParams.get('maxPrice');

      if (name) query.set('name', name);
      if (venue) query.set('venue', venue);
      if (cat) query.set('category', cat);
      if (start) query.set('startDate', new Date(start).toISOString());
      if (end) {
        const endObj = new Date(end);
        endObj.setHours(23, 59, 59, 999);
        query.set('endDate', endObj.toISOString());
      }
      if (min) query.set('minPrice', min);
      if (max) query.set('maxPrice', max);

      const hasSearchFilters = Boolean(name || venue || cat || start || end || min || max);
      const endpoint = hasSearchFilters ? '/events/search' : '/events';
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
      setBanner(
        `Confirmed ${tickets} ticket(s) for ${data.booking.event.name} ($${data.booking.totalPrice.toFixed(2)}).`,
      );
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Booking failed.');
    }
  };

  const resetFilters = () => {
    setNameInput('');
    setVenueInput('');
    setCategory('');
    setStartDate('');
    setEndDate('');
    setMinPrice('');
    setMaxPrice('');
    setSearchParams(tab === 'past' ? { tab: 'past' } : {}, { replace: true });
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-white">Discover Events</h1>
          <p className="mt-1 text-sm text-slate-400">
            Browse upcoming shows, conferences, and live experiences.
          </p>
        </div>

        <div className="inline-flex rounded-xl border border-slate-800 bg-slate-900 p-1">
          <button
            type="button"
            onClick={() => setTab('upcoming')}
            className={`rounded-lg px-4 py-1.5 text-sm font-medium transition ${
              tab === 'upcoming'
                ? 'bg-indigo-600 text-white'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            Upcoming
          </button>
          <button
            type="button"
            onClick={() => setTab('past')}
            className={`rounded-lg px-4 py-1.5 text-sm font-medium transition ${
              tab === 'past' ? 'bg-indigo-600 text-white' : 'text-slate-300 hover:text-white'
            }`}
          >
            Past Events
          </button>
        </div>
      </div>

      {/* Search & Filters */}
      <section className="mb-8 rounded-2xl border border-slate-800 bg-slate-900/60 p-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={nameInput}
              onChange={(e) => setNameInput(e.target.value)}
              placeholder="Search event name..."
              className="w-full rounded-xl border border-slate-700 bg-slate-950 py-2 pl-9 pr-3 text-sm text-white placeholder:text-slate-500 focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <input
            type="text"
            value={venueInput}
            onChange={(e) => setVenueInput(e.target.value)}
            placeholder="Filter by venue..."
            className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:border-indigo-500 focus:outline-none"
          />

          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
          >
            <option value="">All Categories</option>
            {CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat.charAt(0).toUpperCase() + cat.slice(1)}
              </option>
            ))}
          </select>

          <div className="flex gap-2">
            <input
              type="number"
              min="0"
              value={minPrice}
              onChange={(e) => setMinPrice(e.target.value)}
              placeholder="Min $"
              className="w-1/2 rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:border-indigo-500 focus:outline-none"
            />
            <input
              type="number"
              min="0"
              value={maxPrice}
              onChange={(e) => setMaxPrice(e.target.value)}
              placeholder="Max $"
              className="w-1/2 rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:border-indigo-500 focus:outline-none"
            />
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
            <span>Date range:</span>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-sm text-white focus:border-indigo-500 focus:outline-none"
            />
            <span>to</span>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-sm text-white focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <button
            type="button"
            onClick={resetFilters}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-300 transition hover:bg-slate-800 hover:text-white"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset Filters
          </button>
        </div>
      </section>

      {banner && (
        <div
          role="status"
          className="mb-6 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-300"
        >
          <span>{banner}</span>
          <Link to="/bookings" className="font-semibold underline hover:text-emerald-200">
            View My Bookings
          </Link>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="mb-6 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-300"
        >
          {error}
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className="h-60 animate-pulse rounded-2xl border border-slate-800 bg-slate-900/50"
            />
          ))}
        </div>
      ) : events.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-800 bg-slate-900/40 p-12 text-center">
          <p className="text-lg font-medium text-slate-200">No events match your criteria</p>
          <p className="mt-1 text-sm text-slate-400">
            Try adjusting your filters or switching between Upcoming and Past tabs.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
          {events.map((event) => (
            <EventCard key={event.id} event={event} onBook={handleBook} />
          ))}
        </div>
      )}
    </div>
  );
}
