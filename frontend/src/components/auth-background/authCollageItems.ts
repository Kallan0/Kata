export type CollageIconName = 'music' | 'tv' | 'gamepad' | 'home' | 'users';
export type CollageTone = 'burgundy' | 'neutral' | 'green';

export interface CollageAvatar {
  initial: string;
  tone: CollageTone;
}

export interface FloatingCardItem {
  variant: 'card';
  id: string;
  category: string;
  icon: CollageIconName;
  categoryTone: CollageTone;
  badge?: string;
  badgeTone?: CollageTone;
  title: string;
  subtitle: string;
  positionClassName: string;
  widthClassName?: string;
  avatars?: CollageAvatar[];
  footerLeft?: string;
  footerRight?: string;
  footerRightTone?: 'muted' | 'burgundy';
}

export interface FloatingBubbleItem {
  variant: 'bubble';
  id: string;
  title: string;
  quote: string;
  avatars: CollageAvatar[];
  positionClassName: string;
}

export type AuthCollageItem = FloatingCardItem | FloatingBubbleItem;

/**
 * Editable configuration for the floating background cards on the Sign In / Register page.
 */
export const AUTH_COLLAGE_ITEMS: AuthCollageItem[] = [
  {
    variant: 'card',
    id: 'concert',
    category: 'Concert',
    icon: 'music',
    categoryTone: 'burgundy',
    badge: '14 seats left',
    title: 'Midnight Indie Live',
    subtitle: 'The Velvet Room · Sat, 9:00 PM',
    positionClassName: 'hidden md:flex top-10 left-8 lg:left-14 -rotate-3',
    widthClassName: 'w-72',
    avatars: [
      { initial: 'A', tone: 'burgundy' },
      { initial: 'M', tone: 'neutral' },
      { initial: 'J', tone: 'green' },
    ],
    footerRight: '+42 going',
    footerRightTone: 'muted',
  },
  {
    variant: 'card',
    id: 'football-screening',
    category: 'Football Screening',
    icon: 'tv',
    categoryTone: 'burgundy',
    badge: 'Live in 2h',
    badgeTone: 'neutral',
    title: 'Champions Final Watch',
    subtitle: 'Rooftop Sports Lounge · 7:45 PM',
    positionClassName: 'hidden md:flex top-12 right-8 lg:right-14 rotate-2',
    widthClassName: 'w-72',
    footerLeft: '28 fans RSVP’d',
    footerRightTone: 'burgundy',
    footerRight: '180/-',
  },
  {
    variant: 'card',
    id: 'group-games',
    category: 'Group Games',
    icon: 'gamepad',
    categoryTone: 'neutral',
    badge: '2 spots',
    badgeTone: 'green',
    title: 'Catan & Board Night',
    subtitle: 'Mews Café · 6 / 8 players',
    positionClassName: 'hidden lg:flex top-1/2 -translate-y-1/2 left-6 xl:left-16 rotate-2',
    widthClassName: 'w-64',
  },
  {
    variant: 'card',
    id: 'house-party',
    category: 'House Party',
    icon: 'home',
    categoryTone: 'neutral',
    badge: 'Confirmed',
    badgeTone: 'green',
    title: 'Vinyl & Tapas Loft',
    subtitle: 'Mission Loft · 12 guests · Fri 8 PM',
    positionClassName: 'hidden md:flex bottom-10 left-8 lg:left-20 rotate-1',
    widthClassName: 'w-72',
  },
  {
    variant: 'bubble',
    id: 'meetup-bubble',
    title: 'Random Meetup · 9 joining',
    quote: '“Anyone free for coffee & a walk?”',
    avatars: [
      { initial: 'S', tone: 'burgundy' },
      { initial: 'D', tone: 'neutral' },
    ],
    positionClassName: 'hidden lg:flex top-1/2 -translate-y-1/2 right-6 xl:right-14 -rotate-2',
  },
  {
    variant: 'card',
    id: 'random-meetup',
    category: 'Random Meetup',
    icon: 'users',
    categoryTone: 'burgundy',
    badge: 'Free',
    title: 'Sunday Coffee & Walk',
    subtitle: 'Dolores Park · Tomorrow, 10:30 AM',
    positionClassName: 'hidden md:flex bottom-10 right-8 lg:right-20 -rotate-2',
    widthClassName: 'w-72',
  },
];
