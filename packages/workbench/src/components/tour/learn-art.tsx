'use client';

import { memo, type ReactNode } from 'react';
import { lucideFootprints, lucidePlay } from '@liveworkspace/icons/lucide';
import { lucideGlyph } from '@liveworkspace/ui';

// A lesson's illustration (liveworkspace/docs/specs/011-workbench/learn.md "What it shows on a desktop"): its glyph on a
// tile over a dotted wash in the app's colour, with a small scene round it (linked boxes, a trail, a stack) picked
// from its id, so cards side by side differ. Done ones fade back. Drawn in the brand ramp, so each app's own colour
// (and a themed tab's) carries through with no palette here.

const PlayGlyph = lucideGlyph(lucidePlay, 10);
const StepsGlyph = lucideGlyph(lucideFootprints, 10);

/** The length badge's glyph: a play mark for a replay, steps for a tour. */
export function LengthGlyph({ kind }: { kind: 'watch' | 'tour' | undefined }) {
  return kind === 'watch' ? <PlayGlyph /> : <StepsGlyph />;
}

// A stable small number from a lesson's id: which scene it wears.
function sceneOf(id: string): 0 | 1 | 2 {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0;
  return (h % 3) as 0 | 1 | 2;
}

// The scenes, in a 160 x 72 box the tile sits in the middle of (64..96 across). Strokes in currentColor.
const SCENES: Record<0 | 1 | 2, ReactNode> = {
  // Linked boxes: one each side of the tile, joined to it by a dashed line.
  0: (
    <>
      <rect x="18" y="26" width="26" height="20" rx="4" />
      <rect x="116" y="26" width="26" height="20" rx="4" />
      <path d="M44 36h14M102 36h14" strokeDasharray="3 3" />
    </>
  ),
  // A trail: dots climbing to the tile, and on beyond it to a flag.
  1: (
    <>
      <circle cx="22" cy="54" r="3.5" />
      <circle cx="40" cy="46" r="3.5" />
      <path d="M26 52l10-4M44 44l14-6M102 34l18-8" strokeDasharray="3 3" />
      <path d="M124 26V12l10 4-10 4" />
    </>
  ),
  // A stack: cards fanned behind the tile, and a spark beside it.
  2: (
    <>
      <rect x="52" y="14" width="56" height="44" rx="6" transform="rotate(-8 80 36)" />
      <rect x="52" y="14" width="56" height="44" rx="6" transform="rotate(7 80 36)" />
      <path d="M128 22v8M124 26h8M30 46v6M27 49h6" />
    </>
  ),
};

export const LessonArt = memo(function LessonArt({
  id,
  icon,
  faded,
  compact = false,
  children,
}: {
  id: string;
  icon: ReactNode;
  /** Done: drawn back, so what is left to learn stands out. */
  faded: boolean;
  /** A phone row's thumbnail: the tile alone, no scene. */
  compact?: boolean;
  /** What sits over it (the length badge). */
  children?: ReactNode;
}) {
  return (
    <div
      aria-hidden
      data-learn-art=""
      className={`relative isolate flex shrink-0 items-center justify-center overflow-hidden bg-brand-50 bg-[radial-gradient(var(--color-brand-200)_1px,transparent_1.25px)] bg-[size:12px_12px] transition-opacity duration-micro dark:bg-brand-500/10 dark:bg-[radial-gradient(color-mix(in_oklab,var(--color-brand-400)_28%,transparent)_1px,transparent_1.25px)] ${
        compact ? 'h-full w-[4.5rem]' : 'h-[5.5rem] w-full'
      } ${faded ? 'opacity-60 saturate-50' : ''}`}
    >
      {compact ? null : (
        <svg
          viewBox="0 0 160 72"
          className="absolute inset-0 -z-10 m-auto h-full w-auto max-w-full text-brand-300 dark:text-brand-500/60"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          focusable="false"
        >
          {SCENES[sceneOf(id)]}
        </svg>
      )}
      <span
        className={`flex items-center justify-center bg-white text-brand-700 shadow-sm ring-1 ring-brand-100 dark:bg-slate-900 dark:text-brand-300 dark:ring-brand-500/30 ${
          compact
            ? 'size-9 rounded-[10px] [&_svg]:size-[18px]'
            : 'size-12 rounded-xl [&_svg]:size-6'
        }`}
      >
        {icon ?? <PlayGlyph />}
      </span>
      {children}
    </div>
  );
});
