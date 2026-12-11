import type { ReactNode } from 'react';

interface AlertBannerProps {
  variant: 'error' | 'success';
  message: string;
  action?: ReactNode;
  className?: string;
}

const VARIANT_STYLES = {
  error: 'border-burgundy/25 bg-burgundy-soft text-burgundy',
  success: 'border-green-ink/20 bg-green-soft text-green-ink',
} as const;

export function AlertBanner({ variant, message, action, className = '' }: AlertBannerProps) {
  return (
    <div
      role={variant === 'error' ? 'alert' : 'status'}
      className={`animate-fade-up flex flex-wrap items-center justify-between gap-sm rounded-card border px-lg py-md font-body text-body-sm ${VARIANT_STYLES[variant]} ${className}`}
    >
      <span>{message}</span>
      {action}
    </div>
  );
}
