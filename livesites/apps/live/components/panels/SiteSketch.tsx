'use client';
// A site's placeholder picture (docs/specs/006-site/site-snapshots.md "The sketch is a site's, never a diagram's"):
// a browser window, its bar with three dots, a header line, a wide hero block and two cards, in the placeholder's
// own slate. Still and dashed it says nothing is drawn yet; loading, its blocks light in turn (header, hero, cards),
// each sketch starting at a point in the loop from its site id so a loading grid ripples. Reduced motion keeps it
// still. Scales with its box, capped so it stays a modest centred sketch in a card.
import { fnv1aString } from '@liveworkspace/model-core/string-hash';

/** One loop of the blocks lighting in turn. */
export const SITE_SKETCH_CYCLE_MS = 2400;

/** Where in the loop a site's loader starts, from its id. */
export function sketchPhaseMs(seed: string): number {
  return fnv1aString(seed) % SITE_SKETCH_CYCLE_MS;
}

// The blocks inside the window, in the order they light.
const BLOCKS = [
  { x: 9, y: 12.5, width: 14, height: 2.5 },
  { x: 9, y: 17.5, width: 46, height: 8 },
  { x: 9, y: 28, width: 21.5, height: 5 },
  { x: 33.5, y: 28, width: 21.5, height: 5 },
] as const;

export function SiteSketch({
  loading = false,
  seed = '',
  caption,
}: {
  /** The picture is on its way: the blocks light in turn. Else the still, dashed "nothing drawn yet" sketch. */
  loading?: boolean;
  /** The site's id, for where in the loop it starts. */
  seed?: string;
  /** Words under it where the box has room (a card, not a row). */
  caption?: string;
}) {
  const phase = loading ? sketchPhaseMs(seed) : 0;
  const step = SITE_SKETCH_CYCLE_MS / BLOCKS.length;
  return (
    <span
      data-site-sketch={loading ? 'loading' : 'empty'}
      className="flex h-full flex-col items-center justify-center gap-2 p-1"
    >
      <svg
        viewBox="0 0 64 40"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden
        className="h-full max-h-20 w-auto text-slate-300 dark:text-slate-600"
      >
        <rect
          x="4"
          y="3"
          width="56"
          height="34"
          rx="3"
          strokeDasharray={loading ? undefined : '3 2.5'}
        />
        <path d="M4 9h56" strokeOpacity="0.7" />
        {[8, 11, 14].map((cx) => (
          <circle key={cx} cx={cx} cy="6" r="0.8" fill="currentColor" stroke="none" />
        ))}
        {BLOCKS.map((b, i) => (
          <rect
            key={i}
            {...b}
            rx="1"
            fill="currentColor"
            stroke="none"
            fillOpacity={loading ? undefined : 0.45}
            className={loading ? 'animate-pulse motion-reduce:animate-none' : undefined}
            style={
              loading
                ? {
                    animationDuration: `${SITE_SKETCH_CYCLE_MS}ms`,
                    animationDelay: `-${(phase + (BLOCKS.length - i) * step) % SITE_SKETCH_CYCLE_MS}ms`,
                  }
                : undefined
            }
          />
        ))}
      </svg>
      {caption ? (
        // Container-queried: only where the box is wide enough to hold the words without crowding the sketch.
        <span className="hidden text-[11px] font-medium text-slate-500 dark:text-slate-400 @min-[140px]:block">
          {caption}
        </span>
      ) : null}
    </span>
  );
}
