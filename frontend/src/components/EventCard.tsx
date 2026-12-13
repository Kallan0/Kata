import { useState } from 'react';
import { Calendar, MapPin, Minus, Plus } from 'lucide-react';
import { formatEventSchedule, formatPrice } from '../lib/format';
import type { EventItem } from '../types';

interface EventCardProps {
  event: EventItem;
  onBook: (eventId: string, tickets: number) => Promise<void>;
  onSelect?: (event: EventItem) => void;
}

export function getEventTimeStatus(dateIso: string): {
  isPast: boolean;
  badgeText: string | null;
  isUrgent: boolean;
} {
  const diffMs = new Date(dateIso).getTime() - Date.now();
  if (diffMs <= 0) {
    return {
      isPast: true,
      badgeText: 'Event has started',
      isUrgent: false,
    };
  }

  const diffHours = diffMs / (1000 * 60 * 60);
  if (diffHours <= 2) {
    return {
      isPast: false,
      badgeText: 'About to start',
      isUrgent: true,
    };
  }
  if (diffHours <= 23) {
    const roundedHours = Math.max(2, Math.round(diffHours));
    return {
      isPast: false,
      badgeText: `Starts in ${roundedHours}h`,
      isUrgent: false,
    };
  }

  return { isPast: false, badgeText: null, isUrgent: false };
}

export const MAX_TICKETS_PER_PURCHASE = 6;

export function EventCard({ event, onBook, onSelect }: EventCardProps) {
  const [stepperOpen, setStepperOpen] = useState(false);
  const [tickets, setTickets] = useState(1);
  const [submitting, setSubmitting] = useState(false);

  const { isPast, badgeText, isUrgent } = getEventTimeStatus(event.dateTime);
  const isSoldOut = event.seatsAvailable <= 0;
  const isBookable = !isPast && !isSoldOut;
  const isLowSeats = !isPast && event.seatsAvailable > 0 && event.seatsAvailable <= 10;
  const maxTickets = Math.min(event.seatsAvailable, MAX_TICKETS_PER_PURCHASE);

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
    if (tickets < maxTickets) {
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

  const seatBadgeText = isPast
    ? 'Closed'
    : isSoldOut
      ? 'Sold Out'
      : `${event.seatsAvailable} seats left`;

  const seatBadgeStyle = isPast
    ? 'bg-neutral-soft text-muted'
    : isLowSeats
      ? 'bg-burgundy-soft text-burgundy'
      : 'bg-neutral-soft text-ink';

  return (
    <article className="flex flex-col justify-between gap-5 rounded-card border border-border bg-surface p-6 shadow-sm transition-shadow duration-stepper ease-stepper hover:shadow-md">
      <div className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-2">
          <span className="font-label text-label-xs capitalize text-muted">{event.category}</span>
          {badgeText && (
            <span
              className={`inline-flex items-center rounded-pill px-3 py-1 font-label text-label-xs tabular-nums ${
                isPast
                  ? 'bg-neutral-soft text-muted'
                  : isUrgent
                    ? 'bg-burgundy-soft text-burgundy'
                    : 'bg-neutral-soft text-ink'
              }`}
            >
              {badgeText}
            </span>
          )}
        </div>

        <h2 className="font-title text-card-title text-balance text-ink">
          {onSelect ? (
            <button
              type="button"
              onClick={() => onSelect(event)}
              className="rounded-sm text-left transition-colors duration-stepper ease-stepper hover:text-burgundy focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-burgundy"
            >
              {event.name}
            </button>
          ) : (
            event.name
          )}
        </h2>

        <div className="flex flex-col gap-1 font-body text-body-sm text-muted">
          <div className="flex items-center gap-1.5">
            <MapPin className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{event.venue}</span>
          </div>
          <div className="flex items-center gap-1.5 tabular-nums">
            <Calendar className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{formatEventSchedule(event.dateTime)}</span>
          </div>
        </div>
      </div>

      <div className="flex flex-col gap-3 border-t border-border pt-3">
        <div className="flex items-center justify-between">
          <span
            className={`font-title text-card-title tabular-nums ${
              isPast ? 'text-muted' : 'text-ink'
            }`}
          >
            {formatPrice(event.ticketPrice)}
          </span>
          <span
            className={`rounded-pill px-3 py-1 font-label text-label-xs tabular-nums ${seatBadgeStyle}`}
          >
            {seatBadgeText}
          </span>
        </div>

        {!isBookable ? (
          <button
            type="button"
            disabled
            className={`min-h-10 w-full cursor-not-allowed rounded-pill bg-neutral-soft px-4 py-2 font-label text-meta ${
              isPast ? 'text-muted' : 'text-ink'
            }`}
          >
            {isPast ? 'Book' : 'Sold Out'}
          </button>
        ) : !stepperOpen ? (
          <div className="flex items-center">
            <button
              type="button"
              onClick={handleOpenStepper}
              className="min-h-10 w-full rounded-pill bg-burgundy px-4 py-2 font-label text-meta text-on-accent transition-colors duration-stepper ease-stepper hover:bg-burgundy-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-burgundy focus-visible:ring-offset-2"
            >
              Book
            </button>
          </div>
        ) : (
          <div className="animate-fade-up flex items-center gap-2">
            <div
              className="inline-flex items-center gap-1 rounded-pill bg-neutral-soft p-1"
              role="group"
              aria-label="Ticket quantity"
            >
              <button
                type="button"
                aria-label="Decrease tickets"
                onClick={handleDecrement}
                disabled={submitting}
                className="inline-flex h-8 w-8 items-center justify-center rounded-pill bg-surface text-ink shadow-sm transition-colors duration-stepper ease-stepper hover:bg-canvas disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-burgundy"
              >
                <Minus className="h-4 w-4" />
              </button>
              <span className="w-6 text-center font-label text-meta tabular-nums text-ink">
                {tickets}
              </span>
              <button
                type="button"
                aria-label="Increase tickets"
                onClick={handleIncrement}
                disabled={submitting || tickets >= maxTickets}
                className="inline-flex h-8 w-8 items-center justify-center rounded-pill bg-surface text-ink shadow-sm transition-colors duration-stepper ease-stepper hover:bg-canvas disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-burgundy"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>
            <button
              type="button"
              aria-live="polite"
              onClick={handleConfirm}
              disabled={submitting}
              className="min-h-10 flex-1 rounded-pill bg-burgundy px-4 py-2 font-label text-meta tabular-nums text-on-accent transition-colors duration-stepper ease-stepper hover:bg-burgundy-hover disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-burgundy focus-visible:ring-offset-2"
            >
              {submitting
                ? 'Booking...'
                : `Confirm (${formatPrice(Number((event.ticketPrice * tickets).toFixed(2)))})`}
            </button>
          </div>
        )}
      </div>
    </article>
  );
}
