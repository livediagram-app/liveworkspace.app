// liveworkspace's Start a Project (liveworkspace/docs/specs/010-site/site.md "Start a Project") as the Explorer offers
// it: its address from whichever host the Explorer is on, and its mark, a kit's apps' logos stacked. Light on purpose
// (no pictures), as every New menu and Home's hero draw it.
import { BRAND_APPS, BrandMark } from '@liveworkspace/brand';
import type { App } from '@liveworkspace/index-client';
import { workspaceOriginFor } from '@liveworkspace/sites';
import type { CSSProperties } from 'react';

/** liveworkspace's Start a Project, from whichever address the Explorer is on. */
export const kitsUrl = (
  host: string = typeof window === 'undefined' ? '' : window.location.host,
): string => `${workspaceOriginFor(host)}/kits`;

// The apps a project kit spans, in the first kit's order.
const KIT_APPS: readonly App[] = ['liveplanner', 'livediagram', 'livedocuments', 'livehuddle'];

/** The kit's apps' colours as `--kit-ring` and `--kit-wash` (light) and their `-dark` twins: a gradient through each
 *  app's accent, for a border, and the same accents faint, for a wash. */
export const kitInks: CSSProperties = (() => {
  const stops = (scheme: 'light' | 'dark', alpha: number | null) =>
    `linear-gradient(110deg, ${KIT_APPS.map((app) => {
      const c = BRAND_APPS[app].lockup[scheme].accent;
      return alpha === null ? c : `color-mix(in srgb, ${c} ${alpha}%, transparent)`;
    }).join(', ')})`;
  return {
    '--kit-ring': stops('light', null),
    '--kit-ring-dark': stops('dark', null),
    '--kit-wash': stops('light', 9),
    '--kit-wash-dark': stops('dark', 14),
  } as CSSProperties;
})();

// Each size's row, disc and logo. `md` is Home's Start a Project bar: 24 px discs overlapping by 6 px, about 78 px
// across. `sm` is a New menu's New Project card (Work Tracker 1672): 20 px discs overlapping by 5 px, about 65 px, the
// share of a 224 px menu's row its tiles' icons take; at `md` the row took a third of the card and cut its words off.
const MARK_SIZES = {
  md: {
    row: '-space-x-1.5 motion-safe:group-hover:-space-x-0.5 motion-safe:group-focus-visible:-space-x-0.5',
    disc: 'size-6',
    logo: 'size-4',
  },
  sm: {
    row: '-space-x-[5px] motion-safe:group-hover:-space-x-px motion-safe:group-focus-visible:-space-x-px',
    disc: 'size-5',
    logo: 'size-3.5',
  },
} as const;

/** A kit's apps' logos, overlapping, each on a disc cut out of the surface behind it (`ring`, the surface's colour);
 *  they part a little when the `group` they sit in is pointed at. `size` picks Home's (`md`) or a menu's (`sm`). */
export function KitMarks({ ring, size = 'md' }: { ring: string; size?: keyof typeof MARK_SIZES }) {
  const s = MARK_SIZES[size];
  return (
    <span
      aria-hidden
      data-kit-marks={size}
      className={`flex shrink-0 transition-[margin] duration-micro ${s.row}`}
    >
      {KIT_APPS.map((app) => (
        <span
          key={app}
          className={`flex ${s.disc} items-center justify-center rounded-full ring-2 ${ring}`}
        >
          <BrandMark app={app} className={s.logo} />
        </span>
      ))}
    </span>
  );
}
