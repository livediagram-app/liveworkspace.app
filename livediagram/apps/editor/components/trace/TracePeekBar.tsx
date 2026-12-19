'use client';

// Trace's peek on a phone (docs/specs/008-canvas/trace.md "On a phone"): with Tools stepped aside so the canvas shows
// the trace, a bar at the foot keeps the summary line and the way back to the view.

import { useEffect } from 'react';
import { lucideChevronUp } from '@liveworkspace/icons/lucide';
import { Button, lucideGlyph, Portal } from '@liveworkspace/ui';

const UpIcon = /* @__PURE__ */ lucideGlyph(lucideChevronUp, 16);

export function TracePeekBar({ summary, onBack }: { summary: string; onBack: () => void }) {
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
          <p role="status" aria-live="polite" className="line-clamp-2 min-w-0 flex-1 leading-snug">
            {summary}
          </p>
          <Button type="button" variant="secondary" size="sm" className="shrink-0" onClick={onBack}>
            <UpIcon size={16} />
            Show List
          </Button>
        </div>
      </div>
    </Portal>
  );
}
