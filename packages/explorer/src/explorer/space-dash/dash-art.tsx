// The Dashboard's card backgrounds (owner, 2026-12-12: illustrated, modern, in keeping with the brand, never tacky or
// overwhelming). No pictures of things: each card is lit in one app's colour, the way the brand's Living Prism is lit.
// A hairline of that colour along its top edge, a soft glow falling from its top right corner, and over the glow the
// prism's own geometry, a faint isometric lattice, showing only where the light reaches. Each card carries a
// different app's light, so the page reads as one family. Gradients only: it follows the theme and costs nothing.

import type { CSSProperties } from 'react';
import { BRAND_APPS, type BrandApp } from '@liveworkspace/brand';

/** Which app's light each card carries: varied round the page, never two neighbours the same. */
const CARD_APP: Record<string, BrandApp> = {
  recent: 'livedocuments',
  links: 'liveknowledge',
  images: 'livedesign',
  storage: 'livediagram',
  people: 'livehuddle',
  trash: 'liveplanner',
  activity: 'livediagram',
  // Home's widgets (one-explorer.md "Home"), lit the same way.
  continue: 'livediagram',
  pinned: 'livedocuments',
  inbox: 'livehuddle',
  'most-used': 'liveplanner',
  'my-cards': 'liveplanner',
  'live-now': 'livehuddle',
  // The widgets added on 2026-12-13.
  waiting: 'livediagram',
  due: 'liveplanner',
  calls: 'livehuddle',
  forms: 'liveplanner',
  automations: 'livedesign',
  used: 'liveknowledge',
  // The editors' panel's own (one-explorer.md "The editors' panel: Home's dashboard").
  'comments-here': 'livedocuments',
  'here-now': 'livehuddle',
};

// Any other card (a folder or knowledgebase widget, named by its id): an app picked from its id, so it keeps its light.
const ANY: readonly BrandApp[] = [
  'livediagram',
  'liveplanner',
  'livedocuments',
  'livedesign',
  'livehuddle',
  'liveknowledge',
  'livesites',
  'livepeople',
];
function appFor(id: string): BrandApp {
  const own = CARD_APP[id];
  if (own) return own;
  if (id.startsWith('knowledge-')) return 'liveknowledge';
  // The panel's This <Kind>, `this-<app>`: lit in the open item's app's own colour.
  const app = id.startsWith('this-') ? (id.slice(5) as BrandApp) : null;
  if (app && app in BRAND_APPS) return app;
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) | 0;
  return ANY[Math.abs(h) % ANY.length]!;
}

// The prism's lattice: lines at 30 degrees either way and upright, every 22px, drawn once as a tile.
const LATTICE = `url("data:image/svg+xml,${encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" width="38.1" height="22" viewBox="0 0 38.1 22">' +
    '<path d="M0 11L19.05 0L38.1 11L19.05 22Z M19.05 0V22" fill="none" stroke="black" stroke-width="0.6"/></svg>',
)}")`;

/** A card's background light, in its app's colour. */
export function DashArt({ id }: { id: string }) {
  const app = appFor(id);
  const { light, dark } = BRAND_APPS[app].palettes;
  const style = {
    '--art-l': light.vivid,
    '--art-d': dark.vivid,
  } as CSSProperties;
  return (
    <span
      aria-hidden
      style={style}
      className="pointer-events-none absolute inset-0 -z-10 overflow-hidden rounded-[inherit] [--art:var(--art-l)] dark:[--art:var(--art-d)]"
    >
      {/* The glow falling from the top right corner. */}
      <span className="absolute inset-0 opacity-[0.09] [background:radial-gradient(120%_90%_at_100%_0%,var(--art),transparent_60%)] dark:opacity-[0.14]" />
      {/* The prism's lattice, only where the light reaches. */}
      <span
        className="absolute inset-0 bg-[var(--art)] opacity-[0.16] dark:opacity-[0.22]"
        style={{
          maskImage: `${LATTICE}, radial-gradient(90% 75% at 100% 0%, black, transparent 70%)`,
          WebkitMaskImage: `${LATTICE}, radial-gradient(90% 75% at 100% 0%, black, transparent 70%)`,
          maskComposite: 'intersect',
          WebkitMaskComposite: 'source-in',
        }}
      />
      {/* A hairline of light along the top edge, brightest at the right. */}
      <span className="absolute inset-x-6 top-0 h-px opacity-60 [background:linear-gradient(90deg,transparent,var(--art)_70%,transparent)] dark:opacity-70" />
    </span>
  );
}
