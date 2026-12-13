import { Gamepad2, Home, Music, Tv, Users } from 'lucide-react';
import type {
  AuthCollageItem,
  CollageAvatar,
  CollageIconName,
  CollageTone,
} from './authCollageItems';

const CATEGORY_TONE_CLASSES: Record<CollageTone, string> = {
  burgundy: 'bg-burgundy-soft text-burgundy',
  neutral: 'bg-neutral-soft text-ink',
  green: 'bg-green-soft text-green-ink',
};

const AVATAR_TONE_CLASSES: Record<CollageTone, string> = {
  burgundy: 'bg-burgundy text-on-accent',
  neutral: 'bg-neutral-soft text-ink',
  green: 'bg-green-soft text-green-ink',
};

function CollageIcon({ name }: { name: CollageIconName }) {
  const iconProps = { className: 'h-3.5 w-3.5', strokeWidth: 1.75 };
  switch (name) {
    case 'music':
      return <Music {...iconProps} />;
    case 'tv':
      return <Tv {...iconProps} />;
    case 'gamepad':
      return <Gamepad2 {...iconProps} />;
    case 'home':
      return <Home {...iconProps} />;
    case 'users':
      return <Users {...iconProps} />;
  }
}

function AvatarStack({
  avatars,
  sizeClassName = 'h-6 w-6',
}: {
  avatars: CollageAvatar[];
  sizeClassName?: string;
}) {
  return (
    <div className="flex items-center -space-x-1.5">
      {avatars.map((avatar, index) => (
        <span
          key={`${avatar.initial}-${index}`}
          className={`flex items-center justify-center rounded-pill font-label text-label-xs ring-2 ring-surface ${sizeClassName} ${AVATAR_TONE_CLASSES[avatar.tone]}`}
        >
          {avatar.initial}
        </span>
      ))}
    </div>
  );
}

/**
 * Renders a single floating decorative card or meetup bubble for the auth collage background.
 */
export function FloatingCard({ item }: { item: AuthCollageItem }) {
  if (item.variant === 'bubble') {
    return (
      <div
        className={`absolute items-center gap-3 rounded-pill border border-border bg-surface/95 px-4 py-3 shadow-sm ${item.positionClassName}`}
      >
        <AvatarStack avatars={item.avatars} sizeClassName="h-7 w-7" />
        <div>
          <p className="font-label text-meta text-ink">{item.title}</p>
          <p className="font-body text-label-xs text-muted">{item.quote}</p>
        </div>
      </div>
    );
  }

  const hasFooter = Boolean(item.avatars?.length || item.footerLeft || item.footerRight);

  return (
    <div
      className={`absolute flex-col gap-3 rounded-card border border-border bg-surface/95 p-4 shadow-sm ${item.widthClassName ?? 'w-72'} ${item.positionClassName}`}
    >
      <div className="flex items-center justify-between gap-2">
        <span
          className={`inline-flex items-center gap-1 rounded-pill px-2 py-1 font-label text-label-xs ${CATEGORY_TONE_CLASSES[item.categoryTone]}`}
        >
          <CollageIcon name={item.icon} />
          {item.category}
        </span>

        {item.badge && (
          <span
            className={`font-label text-label-xs tabular-nums ${
              item.badgeTone
                ? `rounded-pill px-2 py-1 ${CATEGORY_TONE_CLASSES[item.badgeTone]}`
                : 'text-muted'
            }`}
          >
            {item.badge}
          </span>
        )}
      </div>

      <div>
        <p className="font-title text-card-title text-ink">{item.title}</p>
        <p className="font-body text-body-sm text-muted">{item.subtitle}</p>
      </div>

      {hasFooter && (
        <div className="flex items-center justify-between border-t border-border pt-1">
          {item.avatars?.length ? (
            <AvatarStack avatars={item.avatars} />
          ) : (
            <span className="font-label text-meta tabular-nums text-ink">{item.footerLeft}</span>
          )}
          {item.footerRight && (
            <span
              className={`font-label text-meta tabular-nums ${
                item.footerRightTone === 'burgundy' ? 'text-burgundy' : 'text-muted'
              }`}
            >
              {item.footerRight}
            </span>
          )}
        </div>
      )}
    </div>
  );
}
