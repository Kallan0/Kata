import { ReactNode, useEffect, useId } from 'react';
import { X } from 'lucide-react';

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  description: string;
  cancelLabel: string;
  confirmLabel: string;
  confirmingLabel?: string;
  confirmVariant?: 'red' | 'black';
  busy?: boolean;
  onCancel: () => void;
  onConfirm: () => void;
  children?: ReactNode;
}

const CONFIRM_VARIANT_STYLES = {
  red: 'bg-red-600 hover:bg-red-700 focus-visible:ring-red-600',
  black: 'bg-black hover:bg-ink focus-visible:ring-black',
} as const;

/**
 * Shared Eventful iOS-style confirmation modal for destructive or session actions.
 */
export function ConfirmDialog({
  open,
  title,
  description,
  cancelLabel,
  confirmLabel,
  confirmingLabel = 'Processing...',
  confirmVariant = 'red',
  busy = false,
  onCancel,
  onConfirm,
  children,
}: ConfirmDialogProps) {
  const titleId = useId();

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !busy) {
        onCancel();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, busy, onCancel]);

  if (!open) {
    return null;
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      onClick={(e) => {
        if (e.target === e.currentTarget && !busy) {
          onCancel();
        }
      }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/25 p-4 backdrop-blur-sm"
    >
      <div className="animate-modal-in flex w-full max-w-md flex-col gap-5 rounded-card border border-border bg-surface p-6 shadow-xl">
        <div className="flex items-start justify-between gap-3">
          <div className="flex flex-col gap-1">
            <h2 id={titleId} className="font-title text-card-title text-ink">
              {title}
            </h2>
            <p className="font-body text-body-sm text-muted">{description}</p>
          </div>
          <button
            type="button"
            aria-label="Close confirmation popup"
            disabled={busy}
            onClick={onCancel}
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-pill bg-neutral-soft text-muted transition-colors duration-stepper ease-stepper hover:text-ink disabled:opacity-50"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {children}

        <div className="flex items-center justify-end gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={onCancel}
            className="min-h-10 rounded-pill bg-neutral-soft px-4 py-2 font-label text-meta text-ink transition-colors duration-stepper ease-stepper hover:bg-border disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-burgundy"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={onConfirm}
            className={`min-h-10 rounded-pill px-5 py-2 font-label text-meta text-on-accent transition-colors duration-stepper ease-stepper disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 ${CONFIRM_VARIANT_STYLES[confirmVariant]}`}
          >
            {busy ? confirmingLabel : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
