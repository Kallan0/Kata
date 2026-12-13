import { useState } from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { EventDateTimePicker } from './EventDateTimePicker';

describe('EventDateTimePicker', () => {
  it('allows selecting a new date and time and confirms on OK while ignoring Cancel', async () => {
    const user = userEvent.setup();
    const onChangeSpy = vi.fn();
    const initialDate = new Date(2026, 11, 10, 10, 0, 0, 0); // Dec 10, 2026 10:00 AM

    function Harness() {
      const [date, setDate] = useState<Date | null>(initialDate);
      return (
        <EventDateTimePicker
          id="test-datetime"
          value={date}
          onChange={(next) => {
            onChangeSpy(next);
            setDate(next);
          }}
        />
      );
    }

    render(<Harness />);

    const input = screen.getByPlaceholderText(/select date & time/i) as HTMLInputElement;
    expect(input.value).toContain('Dec 10, 2026');

    // Open calendar and select day 20 + 2:30 PM, then confirm with OK
    await user.click(input);
    const day20 = screen.getByRole('gridcell', { name: /december 20th, 2026/i });
    await user.click(day20);

    const timeOption = screen.getByRole('option', { name: '2:30 PM' });
    await user.click(timeOption);

    await user.click(screen.getByRole('button', { name: /^ok$/i }));

    expect(onChangeSpy).toHaveBeenCalledTimes(1);
    const confirmedDate = onChangeSpy.mock.calls[0][0] as Date;
    expect(confirmedDate.getFullYear()).toBe(2026);
    expect(confirmedDate.getMonth()).toBe(11);
    expect(confirmedDate.getDate()).toBe(20);
    expect(confirmedDate.getHours()).toBe(14);
    expect(confirmedDate.getMinutes()).toBe(30);
    expect(input.value).toContain('Dec 20, 2026');
    expect(input.value).toContain('2:30 PM');

    // Re-open, select day 25, then click Cancel -> value stays Dec 20
    await user.click(input);
    await user.click(screen.getByRole('gridcell', { name: /december 25th, 2026/i }));
    await user.click(screen.getByRole('button', { name: /^cancel$/i }));

    expect(onChangeSpy).toHaveBeenCalledTimes(1);
    expect(input.value).toContain('Dec 20, 2026');
  }, 15000);

  it('starts from null (Add Event), ignores raw typing, and commits selected day on OK', async () => {
    const user = userEvent.setup();
    const onChangeSpy = vi.fn();

    function NullHarness() {
      const [date, setDate] = useState<Date | null>(null);
      return (
        <EventDateTimePicker
          id="null-datetime"
          value={date}
          onChange={(next) => {
            onChangeSpy(next);
            setDate(next);
          }}
        />
      );
    }

    render(<NullHarness />);

    const input = screen.getByPlaceholderText(/select date & time/i) as HTMLInputElement;
    expect(input.value).toBe('');

    await user.click(input);
    await user.type(input, 'invalid text');

    // Select a different day in the current open month and confirm
    const dayCells = screen.getAllByRole('gridcell');
    const day15 = dayCells.find((cell) => cell.textContent === '15' && !cell.className.includes('outside-month'));
    expect(day15).toBeDefined();
    await user.click(day15!);
    await user.click(screen.getByRole('button', { name: /^ok$/i }));

    expect(onChangeSpy).toHaveBeenCalledTimes(1);
    const confirmed = onChangeSpy.mock.calls[0][0] as Date;
    expect(confirmed.getDate()).toBe(15);
  }, 15000);

  it('disables past dates before minDate so yesterday cannot be selected', async () => {
    const user = userEvent.setup();
    const onChangeSpy = vi.fn();
    const minDate = new Date(2026, 11, 13, 12, 0, 0, 0); // Dec 13, 2026 12:00 PM

    function BoundedHarness() {
      const [date, setDate] = useState<Date | null>(null);
      return (
        <EventDateTimePicker
          id="bounded-datetime"
          value={date}
          minDate={minDate}
          onChange={(next) => {
            onChangeSpy(next);
            setDate(next);
          }}
        />
      );
    }

    render(<BoundedHarness />);

    const input = screen.getByPlaceholderText(/select date & time/i) as HTMLInputElement;
    await user.click(input);

    const yesterday = screen.getByRole('gridcell', { name: /december 12th, 2026/i });
    expect(yesterday).toHaveAttribute('aria-disabled', 'true');
    await user.click(yesterday);

    // Selecting OK must still never confirm Dec 12 (yesterday)
    await user.click(screen.getByRole('button', { name: /^ok$/i }));
    if (onChangeSpy.mock.calls.length > 0) {
      const picked = onChangeSpy.mock.calls[0][0] as Date;
      expect(picked.getDate()).not.toBe(12);
    }
  }, 15000);
});
