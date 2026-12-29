'use client';
// The Design panel's pictures for its visual choices (site-editor.md "Right panel"): alignment, direction, a picture's
// fit and its frame's shape. Lucide where it has the glyph, else a drawing in the same grammar (1.5 stroke on a 16
// grid, currentColor), so a choice reads by its picture before its name.
import {
  lucideColumns3,
  lucideLayoutGrid,
  lucideTextAlignCenter,
  lucideTextAlignEnd,
  lucideTextAlignStart,
} from '@liveworkspace/icons/lucide';
import { lucideGlyph } from '@livesites/ui';

export const AlignStartGlyph = lucideGlyph(lucideTextAlignStart, 15);
export const AlignCentreGlyph = lucideGlyph(lucideTextAlignCenter, 15);
export const AlignEndGlyph = lucideGlyph(lucideTextAlignEnd, 15);
export const RowGlyph = lucideGlyph(lucideColumns3, 15);
export const GridGlyph = lucideGlyph(lucideLayoutGrid, 15);

const STROKE = {
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.5,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
} as const;

/** Three bars one above another: a column. */
export function StackGlyph() {
  return (
    <svg viewBox="0 0 16 16" className="size-[15px]" aria-hidden>
      <rect x="2.5" y="2" width="11" height="3" rx="1" {...STROKE} />
      <rect x="2.5" y="6.5" width="11" height="3" rx="1" {...STROKE} />
      <rect x="2.5" y="11" width="11" height="3" rx="1" {...STROKE} />
    </svg>
  );
}

/** A frame with a picture filling it, cropped past its edges (Fill), or sitting whole inside it (Fit). */
export function FitGlyph({ fit }: { fit: 'cover' | 'contain' }) {
  return (
    <svg viewBox="0 0 16 16" className="size-[15px]" aria-hidden>
      <rect x="1.75" y="3" width="12.5" height="10" rx="1.5" {...STROKE} />
      {fit === 'cover' ? (
        <path d="M1.75 11l3.5-3.5 2.5 2.5 2-2 4.5 4.5" {...STROKE} />
      ) : (
        <rect x="5" y="5.5" width="6" height="5" rx="0.75" fill="currentColor" opacity="0.55" />
      )}
    </svg>
  );
}

/** A frame of the shape an aspect makes, drawn to fit an 18px square; Original a frame with corner ticks. */
export function AspectGlyph({ aspect }: { aspect: string }) {
  if (aspect === 'auto')
    return (
      <svg viewBox="0 0 18 18" className="size-[17px]" aria-hidden>
        <path
          d="M3 6.5V4a1 1 0 0 1 1-1h2.5M11.5 3H14a1 1 0 0 1 1 1v2.5M15 11.5V14a1 1 0 0 1-1 1h-2.5M6.5 15H4a1 1 0 0 1-1-1v-2.5"
          {...STROKE}
        />
      </svg>
    );
  const [w, h] = aspect.split('/').map(Number) as [number, number];
  const scale = 14 / Math.max(w, h);
  const fw = w * scale;
  const fh = h * scale;
  return (
    <svg viewBox="0 0 18 18" className="size-[17px]" aria-hidden>
      <rect x={(18 - fw) / 2} y={(18 - fh) / 2} width={fw} height={fh} rx="1.5" {...STROKE} />
    </svg>
  );
}
