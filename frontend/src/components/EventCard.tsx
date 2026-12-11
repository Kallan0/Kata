import { useState } from 'react';
import { Calendar, Clock, MapPin, Minus, Plus, Ticket } from 'lucide-react';
import type { EventItem } from '../types';

interface EventCardProps {
  event: EventItem;
  onBook: (eventId: string, tickets: number) => Promise<void>;
}

function getTimeStatus(dateIso: string): {
  isPast: boolean;
  badgeText: string | null;
  badgeStyle: string;
} {
  const diffMs = new Date(dateIso).getTime() - Date.now();
  if (diffMs <= 0) {
    return {
      isPast: true,
      badgeText: 'Event has started',
      badgeStyle: 'bg-slate-800 text-slate-300 border-slate-700',
    };
  }

  const diffHours = diffMs / (1000 * 60 * 60);
  if (diffHours <= 2) {
    return {
      isPast: false,
      badgeText: 'About to start',
      badgeStyle: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
    };
  }
  if (diffHours <= 23) {
    const roundedHours = Math.max(2, Math.round(diffHours));
    return {
      isPast: false,
      badgeText: `Starts in ${roundedHours}h`,
      badgeStyle: 'bg-indigo-500/15 text-indigo-300 border-indigo-500/30',
    };
  }

  return { isPast: false, badgeText: null, badgeStyle: '' };
}

export function EventCard({ event, onBook }: EventCardProps) {
  const [stepperOpen, setStepperOpen] = useState(false);
  const [tickets, setTickets] = useState(1);
  const [submitting, setSubmitting] = useState(false);

  const { isPast, badgeText, badgeStyle } = getTimeStatus(event.dateTime);
  const isSoldOut = event.seatsAvailable <= 0;
  const isBookable = !isPast && !isSoldOut;

  const formattedDate = new Date(event.dateTime).toLocaleString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

  const handleOpenStepper = () => {
    setTickets(1);
    setStepperOpen(true);
  };

  const handleDecrement = () => {
    if (tickets <= 1) {
      setStepperOpen(false);
      return;
    }
    setTickets((prev) => prev - 1);
  };

  const handleIncrement = () => {
    if (tickets < event.seatsAvailable) {
      setTickets((prev) => prev + 1);
    }
  };

  const handleConfirm = async () => {
    setSubmitting(true);
    try {
      await onBook(event.id, tickets);
      setStepperOpen(false);
      setTickets(1);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <article className="flex flex-col justify-between rounded-2xl border border-slate-800 bg-slate-900/75 p-5 shadow-lg transition hover:border-indigo-500/40">
      <div>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="rounded-full border border-indigo-500/30 bg-indigo-500/10 px-2.5 py-0.5 text-xs font-medium capitalize text-indigo-300">
              {event.category}
            </span>
            <span className="font-mono text-xs text-slate-400">{event.eventCode}</span>
          </div>
          {badgeText && (
            <span
              className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium ${badgeStyle}`}
            >
              <Clock className="h-3 w-3" />
              {badgeText}
            </span>
          )}
        </div>

        <h3 className="mb-2 text-lg font-semibold text-white">{event.name}</h3>

        <div className="space-y-1.5 text-sm text-slate-300">
          <p className="flex items-center gap-2">
            <MapPin className="h-4 w-4 shrink-0 text-slate-400" />
            <span>{event.venue}</span>
          </p>
          <p className="flex items-center gap-2">
            <Calendar className="h-4 w-4 shrink-0 text-slate-400" />
            <span>{formattedDate}</span>
          </p>
          <p className="flex items-center gap-2">
            <Ticket className="h-4 w-4 shrink-0 text-slate-400" />
            <span>
              {event.seatsAvailable > 0
                ? `${event.seatsAvailable} seats available`
                : 'No seats remaining'}
            </span>
          </p>
        </div>
      </div>

      <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-slate-800 pt-4">
        <div>
          <span className="block text-xs text-slate-400">Ticket Price</span>
          <span className="text-xl font-bold text-white">${event.ticketPrice.toFixed(2)}</span>
        </div>

        {!isBookable ? (
          <button
            type="button"
            disabled
            className="cursor-not-allowed rounded-xl bg-slate-800 px-4 py-2 text-sm font-medium text-slate-400"
          >
            {isPast ? 'Event Started' : 'Sold Out'}
          </button>
        ) : !stepperOpen ? (
          <button
            type="button"
            onClick={handleOpenStepper}
            className="rounded-xl bg-indigo-600 px-5 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-500"
          >
            Book
          </button>
        ) : (
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center rounded-xl border border-slate-700 bg-slate-950">
              <button
                type="button"
                aria-label="Decrease tickets"
                onClick={handleDecrement}
                disabled={submitting}
                className="p-2 text-slate-300 transition hover:text-white disabled:opacity-40"
              >
                <Minus className="h-4 w-4" />
              </button>
              <span className="min-w-[2rem] text-center text-sm font-semibold text-white">
                {tickets}
              </span>
              <button
                type="button"
                aria-label="Increase tickets"
                onClick={handleIncrement}
                disabled={submitting || tickets >= event.seatsAvailable}
                className="p-2 text-slate-300 transition hover:text-white disabled:opacity-40"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>
            <button
              type="button"
              onClick={handleConfirm}
              disabled={submitting}
              className="rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-emerald-500 disabled:opacity-50"
            >
              {submitting
                ? 'Booking...'
                : `Confirm ($${(event.ticketPrice * tickets).toFixed(2)})`}
            </button>
          </div>
        )}
      </div>
    </article>
  );
}
