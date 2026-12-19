'use client';

// Find & Replace's peek on a phone (docs/specs/007-editor/find-and-replace.md "Going to a match"): with Tools stepped
// aside so the canvas shows the match, a bar at the foot keeps which match this is, Previous and Next, and the way
// back to the list. Escape does as Show List.
import { useEffect } from 'react';
import { lucideChevronDown, lucideChevronUp } from '@liveworkspace/icons/lucide';
import { Button, lucideGlyph, Portal } from '@liveworkspace/ui';

const UpIcon = /* @__PURE__ */ lucideGlyph(lucideChevronUp, 16);
const DownIcon = /* @__PURE__ */ lucideGlyph(lucideChevronDown, 16);

export function FindReplacePeekBar({
  line,
  onPrevious,
  onNext,
  onBack,
}: {
  line: string;
  onPrevious: () => void;
  onNext: () => void;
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
  const step =
    'flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-lg text-slate-700 hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-brand-600 dark:text-slate-200 dark:hover:bg-slate-800';
  return (
    <Portal>
      <div
        role="region"
        aria-label="Find & Replace"
        data-find-replace-peek=""
        className="fixed inset-x-0 bottom-0 z-[var(--z-popover)] mx-auto w-full max-w-lg rounded-t-2xl border border-b-0 border-slate-200 bg-white px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-2 text-sm text-slate-900 shadow-[0_-8px_40px_-12px_rgb(0_0_0/0.25)] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
      >
        <div className="flex items-center gap-1">
          <p role="status" aria-live="polite" className="min-w-0 flex-1 truncate pl-1 tabular-nums">
            {line}
          </p>
          <button type="button" aria-label="Previous match" onClick={onPrevious} className={step}>
            <UpIcon size={18} />
          </button>
          <button type="button" aria-label="Next match" onClick={onNext} className={step}>
            <DownIcon size={18} />
          </button>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            className="ml-1 h-11 shrink-0"
            onClick={onBack}
          >
            Show List
          </Button>
        </div>
      </div>
    </Portal>
  );
}
