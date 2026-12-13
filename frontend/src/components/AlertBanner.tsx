import { ReactNode, useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';

interface AlertBannerProps {
  variant: 'error' | 'success';
  message: string;
  action?: ReactNode;
  className?: string;
  autoDismissMs?: number;
  onDismiss?: () => void;
}

const VARIANT_STYLES = {
  error: 'border-burgundy/25 bg-burgundy-soft text-burgundy',
  success: 'border-green-ink/20 bg-green-soft text-green-ink',
} as const;

export function AlertBanner({
  variant,
  message,
  action,
  className = '',
  autoDismissMs = 5000,
  onDismiss,
}: AlertBannerProps) {
  const [visible, setVisible] = useState(true);
  const onDismissRef = useRef(onDismiss);
  onDismissRef.current = onDismiss;

  useEffect(() => {
    setVisible(true);
    if (autoDismissMs <= 0) return;

    const timer = window.setTimeout(() => {
      setVisible(false);
      onDismissRef.current?.();
    }, autoDismissMs);

    return () => window.clearTimeout(timer);
  }, [message, autoDismissMs]);

  if (!visible) {
    return null;
  }

  const handleClose = () => {
    setVisible(false);
    onDismissRef.current?.();
  };

  return (
    <div
      role={variant === 'error' ? 'alert' : 'status'}
      className={`animate-fade-up flex flex-wrap items-center justify-between gap-2 rounded-card border px-4 py-3 font-body text-body-sm ${VARIANT_STYLES[variant]} ${className}`}
    >
      <span>{message}</span>
      <div className="flex items-center gap-2">
        {action}
        <button
          type="button"
          aria-label="Dismiss notification"
          onClick={handleClose}
          className="inline-flex h-6 w-6 items-center justify-center rounded-pill opacity-70 transition-opacity duration-stepper ease-stepper hover:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-current"
        >
          <X className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
