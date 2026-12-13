import { act, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AlertBanner } from './AlertBanner';

describe('AlertBanner', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('auto-dismisses API error messages after the timeout and invokes onDismiss', () => {
    vi.useFakeTimers();
    const onDismiss = vi.fn();

    render(
      <AlertBanner
        variant="error"
        message="Cannot delete an event that has existing bookings"
        onDismiss={onDismiss}
      />,
    );

    expect(screen.getByRole('alert')).toHaveTextContent(
      'Cannot delete an event that has existing bookings',
    );

    act(() => {
      vi.advanceTimersByTime(4999);
    });
    expect(screen.getByRole('alert')).toBeInTheDocument();
    expect(onDismiss).not.toHaveBeenCalled();

    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  it('auto-dismisses success messages after a custom timeout', () => {
    vi.useFakeTimers();
    const onDismiss = vi.fn();

    render(
      <AlertBanner
        variant="success"
        message='Deleted "Midnight Acoustic Quartet".'
        autoDismissMs={3000}
        onDismiss={onDismiss}
      />,
    );

    expect(screen.getByRole('status')).toBeInTheDocument();

    act(() => {
      vi.advanceTimersByTime(3000);
    });

    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });
});
