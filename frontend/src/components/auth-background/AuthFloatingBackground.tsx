import { AUTH_COLLAGE_ITEMS } from './authCollageItems';
import { FloatingCard } from './FloatingCard';

/**
 * Ambient decorative collage behind the Sign In / Register card.
 */
export function AuthFloatingBackground() {
  return (
    <div
      aria-hidden="true"
      data-testid="auth-floating-background"
      className="pointer-events-none absolute inset-0 select-none overflow-hidden"
    >
      <div className="absolute -left-24 -top-24 h-96 w-96 rounded-pill bg-burgundy-soft/50 blur-3xl" />
      <div className="absolute -bottom-24 -right-24 h-96 w-96 rounded-pill bg-neutral-soft/80 blur-3xl" />

      {AUTH_COLLAGE_ITEMS.map((item) => (
        <FloatingCard key={item.id} item={item} />
      ))}
    </div>
  );
}
