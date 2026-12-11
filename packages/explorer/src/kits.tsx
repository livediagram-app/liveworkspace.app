// liveworkspace's Start a Project (liveworkspace/docs/specs/010-site/site.md "Start a Project") as the Explorer offers
// it: its address from whichever host the Explorer is on, and its mark, a kit's apps' logos together. Light on purpose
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

// Home's Start a Project bar: 24 px discs overlapping by 6 px, about 78 px across, parting a little when pointed at.
const MARKS = {
  row: '-space-x-1.5 motion-safe:group-hover:-space-x-0.5 motion-safe:group-focus-visible:-space-x-0.5',
  disc: 'size-6',
  logo: 'size-4',
} as const;

/** A kit's apps' logos, overlapping, each on a disc cut out of the surface behind it (`ring`, the surface's colour);
 *  they part a little when the `group` they sit in is pointed at. Home's Start a Project bar. */
export function KitMarks({ ring }: { ring: string }) {
  return (
    <span
      aria-hidden
      data-kit-marks=""
      className={`flex shrink-0 transition-[margin] duration-micro ${MARKS.row}`}
    >
      {KIT_APPS.map((app) => (
        <span
          key={app}
          className={`flex ${MARKS.disc} items-center justify-center rounded-full ring-2 ${ring}`}
        >
          <BrandMark app={app} className={MARKS.logo} />
        </span>
      ))}
    </span>
  );
}

/** A kit's apps' logos in a 2 by 2 grid, 34 px square, each white on its app's colour: New Project's tile in a New
 *  menu, where every other row leads with one app's 32 px tile (Work Tracker 1678). */
export function KitGrid() {
  return (
    <span
      aria-hidden
      data-kit-grid=""
      className="grid size-[34px] shrink-0 grid-cols-2 grid-rows-2 gap-0.5"
    >
      {KIT_APPS.map((app) => (
        <span
          key={app}
          data-kit-app={app}
          className="flex items-center justify-center rounded-[4px] text-white"
          style={{ backgroundColor: BRAND_APPS[app].lockup.light.accent }}
        >
          <BrandMark app={app} tone="mono" className="size-[11px]" />
        </span>
      ))}
    </span>
  );
}
