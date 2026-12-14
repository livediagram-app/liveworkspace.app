// The liveworkspace logo at rest, with no client code: the same prism and name as WorkspaceWordmark, drawn by a server
// component and shipping no script. A page Next carries in every page's first load (liveworkspace.app's not-found
// card) draws this one: WorkspaceWordmark is a client component, and its chunk, the apps' palettes with it, loaded on
// every page a second time beside the copy the page's own code already had (Work Tracker 1671). It never turns on
// hover; everywhere else the live WorkspaceWordmark does.

import { PLATFORM_SITE } from '@liveworkspace/sites';
import { BRAND_GRADIENTS, BRAND_MARK_VIEWBOX } from './geometry';
import { prismFrame } from './motion';
import { prismPalette } from './prism';

// As BrandMark's: each stop picks its light or dark colour by the page's `.dark` class.
const STOP_CLASS = '[stop-color:var(--ldm-l)] dark:[stop-color:var(--ldm-d)]';
const BLEND_CLASS = 'mix-blend-multiply dark:mix-blend-screen';
const REST = prismFrame({ turn: 0, open: 0 });
// Ids are document-global: one static logo per page, under its own prefix.
const UID = 'ldm-static';
const LIGHT = prismPalette('livediagram', 'light', PLATFORM_SITE.accent);
const DARK = prismPalette('livediagram', 'dark', PLATFORM_SITE.accent);

/** The liveworkspace prism at rest, in the platform's slate accent, following the page's light or dark scheme. */
export function StaticWorkspaceMark({ className = '' }: { className?: string }) {
  const fill = (gradient: string) => `url(#${UID}-${gradient})`;
  return (
    <svg
      viewBox={BRAND_MARK_VIEWBOX}
      className={`isolate overflow-visible ${className}`.trim()}
      aria-hidden="true"
    >
      <defs>
        {BRAND_GRADIENTS.map(({ key, vector: v, stops }) => (
          <linearGradient
            key={key}
            id={`${UID}-${key}`}
            x1={`${v.x1}%`}
            y1={`${v.y1}%`}
            x2={`${v.x2}%`}
            y2={`${v.y2}%`}
          >
            {stops.map(([stop, offset, opacity]) => (
              <stop
                key={offset}
                offset={`${offset}%`}
                stopOpacity={opacity}
                className={STOP_CLASS}
                style={{ '--ldm-l': LIGHT[stop], '--ldm-d': DARK[stop] } as React.CSSProperties}
              />
            ))}
          </linearGradient>
        ))}
      </defs>
      {/* Back to front, as BrandMark draws it at rest. */}
      <path d={REST.top} fill={fill('backTop')} />
      {REST.sides.map((side, i) => (
        <path
          key={`r${i}`}
          d={side.d}
          fill={fill('backRight')}
          opacity={side.right}
          className={BLEND_CLASS}
        />
      ))}
      {REST.sides.map((side, i) => (
        <path key={`l${i}`} d={side.d} fill={fill('frontLeft')} opacity={side.left} />
      ))}
      <path d={REST.bottom} fill={fill('frontBottom')} className={BLEND_CLASS} />
    </svg>
  );
}

/** WorkspaceWordmark's `md` look, at rest: the prism, then "live" in slate and "workspace". */
export function StaticWorkspaceWordmark({ className = '' }: { className?: string }) {
  return (
    <span
      className={`inline-flex items-center gap-2.5 text-lg font-semibold tracking-tight text-slate-900 dark:text-slate-100 ${className}`}
    >
      <StaticWorkspaceMark className="size-7 shrink-0" />
      {/* A logotype: WCAG 1.4.3 sets text that is part of a logo no contrast minimum, and the contrast audits skip it
          by this mark. */}
      <span data-logotype="">
        <span className="text-slate-500 dark:text-slate-400">live</span>workspace
      </span>
    </span>
  );
}
