// The shared square logo (liveworkspace/docs/specs/003-accounts/accounts.md "The team's logo", organisations.md "The
// organisation's logo"): a team's or an organisation's picture filling a rounded square, with a hairline ring that
// reads in either theme. No ground of its own: a transparent logo shows the surface behind it, and a White or Colour
// background is in the saved pixels (accounts.md "Padding and background"). One look at every size it is drawn: the panel rail's 16 px glyph, the sidebar's 20 and 24 px slots, a
// list's 40 px tile and a page's 56 px badge (48 px on a phone). Decorative: the name beside it names it.

import type { ReactNode } from 'react';

export type SquareLogoSize = 16 | 20 | 24 | 40 | 56;

// Each size's box and corner, matched to the tile it stands in for (the sidebar's rounded-lg tile, a list's
// rounded-xl, a page's rounded-2xl badge).
const BOX: Record<SquareLogoSize, string> = {
  16: 'size-4 rounded-[4px]',
  20: 'size-5 rounded-md',
  24: 'size-6 rounded-lg',
  40: 'size-10 rounded-xl',
  56: 'size-14 rounded-2xl max-sm:size-12',
};

export const SQUARE_LOGO_LOOK = 'shrink-0 object-cover ring-1 ring-slate-900/10 dark:ring-white/20';

export function SquareLogo({
  src,
  size,
  className = '',
  ...data
}: {
  src: string;
  size: SquareLogoSize;
  className?: string;
} & Record<`data-${string}`, string>) {
  return (
    <img
      src={src}
      alt=""
      aria-hidden
      draggable={false}
      decoding="async"
      className={`block max-w-none ${BOX[size]} ${SQUARE_LOGO_LOOK} ${className}`}
      {...data}
    />
  );
}

/** The logo when there is one, else `fallback` (the initials or the glyph it stands in for). */
export function SquareLogoOr({
  src,
  size,
  fallback,
  className,
  ...data
}: {
  src: string | null | undefined;
  size: SquareLogoSize;
  fallback: ReactNode;
  className?: string;
} & Record<`data-${string}`, string>) {
  return src ? <SquareLogo src={src} size={size} className={className} {...data} /> : fallback;
}
