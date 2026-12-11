interface AlertBannerProps {
  variant: 'error' | 'success';
  message: string;
  action?: React.ReactNode;
  className?: string;
}

const VARIANT_STYLES = {
  error: 'border-rose-500/30 bg-rose-500/10 text-rose-300',
  success: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300',
} as const;

export function AlertBanner({ variant, message, action, className = 'mb-6' }: AlertBannerProps) {
  return (
    <div
      role={variant === 'error' ? 'alert' : 'status'}
      className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border px-4 py-3 text-sm ${VARIANT_STYLES[variant]} ${className}`}
    >
      <span>{message}</span>
      {action}
    </div>
  );
}
