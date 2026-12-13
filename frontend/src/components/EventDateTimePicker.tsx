import { useState } from 'react';
import DatePicker from 'react-datepicker';
import { Calendar } from 'lucide-react';

interface EventDateTimePickerProps {
  id?: string;
  value: Date | null;
  onChange: (date: Date | null) => void;
  minDate?: Date;
}

const TIME_INTERVAL_MINUTES = 15;

function getInitialDraftDate(value: Date | null, minDate?: Date): Date {
  if (value) {
    return value;
  }
  if (minDate) {
    const stepMs = TIME_INTERVAL_MINUTES * 60 * 1000;
    return new Date(Math.ceil((minDate.getTime() + 60_000) / stepMs) * stepMs);
  }
  return new Date();
}

/**
 * Date & time picker backed by react-datepicker with explicit Cancel / OK confirmation buttons
 * so picking a schedule never collapses or discards the parent event modal.
 */
export function EventDateTimePicker({ id, value, onChange, minDate }: EventDateTimePickerProps) {
  const [open, setOpen] = useState(false);
  const [draftDate, setDraftDate] = useState<Date | null>(value);

  const handleOpen = () => {
    if (!open) {
      setDraftDate(getInitialDraftDate(value, minDate));
      setOpen(true);
    }
  };

  const handleCancel = () => {
    setDraftDate(value);
    setOpen(false);
  };

  const handleConfirm = () => {
    onChange(draftDate ?? getInitialDraftDate(null, minDate));
    setOpen(false);
  };

  return (
    <div className="relative flex w-full items-center">
      <DatePicker
        id={id}
        selected={open ? draftDate : value}
        onChange={(date: Date | null) => setDraftDate(date)}
        open={open}
        onInputClick={handleOpen}
        onClickOutside={handleCancel}
        shouldCloseOnSelect={false}
        minDate={minDate}
        filterTime={(time) => !minDate || time.getTime() > minDate.getTime()}
        showTimeSelect
        timeIntervals={TIME_INTERVAL_MINUTES}
        dateFormat="MMM d, yyyy h:mm aa"
        placeholderText="Select date & time"
        showPopperArrow={false}
        popperPlacement="bottom-start"
        calendarClassName="eventful-datepicker"
        onChangeRaw={(e) => e?.preventDefault()}
        className="min-h-10 w-full cursor-pointer rounded-input border border-border bg-canvas py-2 pl-3 pr-10 font-body text-body-sm text-ink placeholder:text-muted focus:border-burgundy focus:outline-none focus:ring-2 focus:ring-burgundy"
      >
        <div className="clear-both flex items-center justify-end gap-2 border-t border-border bg-surface px-3 py-2">
          <button
            type="button"
            onClick={handleCancel}
            className="rounded-pill bg-neutral-soft px-3 py-1 font-label text-label-xs text-ink transition-colors duration-stepper ease-stepper hover:bg-border"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            className="rounded-pill bg-burgundy px-4 py-1 font-label text-label-xs text-on-accent transition-colors duration-stepper ease-stepper hover:bg-burgundy-hover"
          >
            OK
          </button>
        </div>
      </DatePicker>
      <Calendar
        className="pointer-events-none absolute right-3 h-4 w-4 text-muted"
        aria-hidden="true"
      />
    </div>
  );
}
