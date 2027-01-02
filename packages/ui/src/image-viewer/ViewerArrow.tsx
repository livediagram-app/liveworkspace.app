'use client';

// Previous and Next over a viewer's stage (liveworkspace/docs/specs/006-media/image-viewer.md "What it shows"): a round
// button at the stage's left or right edge.
import { lucideChevronLeft, lucideChevronRight } from '@liveworkspace/icons/lucide';
import { lucideGlyph } from '../icons/lucide-glyph';
import { Tooltip } from '../Tooltip';

const PrevIcon = /* @__PURE__ */ lucideGlyph(lucideChevronLeft, 22);
const NextIcon = /* @__PURE__ */ lucideGlyph(lucideChevronRight, 22);

const ARROW =
  'absolute top-1/2 z-10 flex size-11 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full bg-slate-900/60 text-white ring-1 ring-white/15 backdrop-blur-sm transition-colors hover:bg-slate-800/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70 motion-reduce:transition-none';

export function ViewerArrow({
  dir,
  label,
  onClick,
}: {
  dir: 'previous' | 'next';
  label: string;
  onClick: () => void;
}) {
  const previous = dir === 'previous';
  return (
    <Tooltip label={label}>
      <button
        type="button"
        aria-label={label}
        onClick={onClick}
        className={`${ARROW} ${previous ? 'left-3 sm:left-4' : 'right-3 sm:right-4'}`}
      >
        {previous ? <PrevIcon aria-hidden /> : <NextIcon aria-hidden />}
      </button>
    </Tooltip>
  );
}
