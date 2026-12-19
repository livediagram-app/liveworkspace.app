'use client';

// Trace's peek on a phone (docs/specs/008-canvas/trace.md "On a phone"): with Tools stepped aside so the canvas shows
// the trace, a bar at the foot keeps what is traced, its two counts in the canvas's colours, and the way back.

import { useEffect } from 'react';
import { lucideChevronUp } from '@liveworkspace/icons/lucide';
import { Button, Chip, lucideGlyph, Portal } from '@liveworkspace/ui';
import { shortName } from './trace-words';
import { SIDES } from './TraceView';

const UpIcon = /* @__PURE__ */ lucideGlyph(lucideChevronUp, 16);

export function TracePeekBar({
  summary,
  name,
  counts,
  onBack,
}: {
  /** The summary line, read out as it changes. */
  summary: string;
  /** The traced box's name, or null with nothing traced or routes showing (the summary line shows). */
  name: string | null;
  counts: { upstream: number; downstream: number } | null;
  onBack: () => void;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented) return;
      e.preventDefault();
      onBack();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onBack]);
  return (
    <Portal>
      <div
        role="region"
        aria-label="Trace"
        data-trace-peek=""
        className="fixed inset-x-0 bottom-0 z-[var(--z-popover)] mx-auto w-full max-w-lg rounded-t-2xl border border-b-0 border-slate-200 bg-white px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 text-sm text-slate-900 shadow-[0_-8px_40px_-12px_rgb(0_0_0/0.25)] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
      >
        <div className="flex items-center gap-3">
          <div className="flex min-w-0 flex-1 flex-col gap-1.5">
            <p
              role="status"
              aria-live="polite"
              className={name ? 'sr-only' : 'line-clamp-2 leading-snug'}
            >
              {summary}
            </p>
            {name ? (
              <p aria-hidden className="truncate font-semibold leading-snug">
                Tracing {`\u201c${shortName(name)}\u201d`}
              </p>
            ) : null}
            {name && counts ? (
              <div aria-hidden className="flex flex-wrap gap-1.5">
                {(['upstream', 'downstream'] as const).map((side) => (
                  <Chip
                    key={side}
                    className={`px-2 py-0.5 text-xs font-medium ${SIDES[side].tint} ${SIDES[side].text}`}
                  >
                    {SIDES[side].word} {counts[side]}
                  </Chip>
                ))}
              </div>
            ) : null}
          </div>
          <Button type="button" variant="secondary" size="sm" className="shrink-0" onClick={onBack}>
            <UpIcon size={16} />
            Show List
          </Button>
        </div>
      </div>
    </Portal>
  );
}
