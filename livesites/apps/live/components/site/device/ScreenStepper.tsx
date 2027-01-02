'use client';
// Which screenful of a long page the device shows, and a step to the next (docs/specs/004-interface-design/
// device-preview.md "Screen 3 of 7"): in the canvas's bottom left, level with the corner cluster. Only while a device
// is held and its page runs past the screen. It reads the view itself and renders only when the number changes, so a
// scroll costs it nothing.
import { HoverCard, lucideGlyph } from '@livesites/ui';
import { lucideChevronDown, lucideChevronUp } from '@liveworkspace/icons/lucide';
import { useIsMobileViewport } from '@liveworkspace/workbench/hooks/ui/useIsMobileViewport';
import { useViewportOf } from '@liveworkspace/workbench/hooks/canvas/useViewportStore';
import { useSiteEditor } from '../site-editor-store';
import { useSiteView } from '../site-view';
import { screenful, stageOf } from './device-hold';
import { useHold } from './hold-store';
import { shownBody } from './shown-body';

const Up = lucideGlyph(lucideChevronUp, 16);
const Down = lucideGlyph(lucideChevronDown, 16);

const BUTTON =
  'relative touch-target-packed flex h-[43px] w-9 cursor-pointer items-center justify-center text-slate-600 outline-none transition-colors duration-micro hover:bg-slate-100 hover:text-slate-900 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-500 disabled:cursor-default disabled:text-slate-300 disabled:hover:bg-transparent dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-slate-50 dark:disabled:text-slate-600';

export function ScreenStepper({ left }: { left: number }) {
  const phone = useIsMobileViewport();
  const { step } = useSiteView();
  const body = shownBody(useSiteEditor((s) => s.frame));
  const placed = useSiteEditor((s) => s.placed);
  // Named here, never read inside the selector: a selector that closes over neither is kept, and so is its old count,
  // when the page grows with the view still.
  const { canvas, clearance, pageHeight } = useHold();
  const now = useViewportOf((view) => {
    if (!body || canvas.height === 0) return '0/0';
    const s = screenful(stageOf({ view, canvas, clearance, body, pageHeight }), body.view);
    return `${s.at}/${s.of}`;
  });
  const [at, of] = now.split('/').map(Number) as [number, number];
  if (phone || !placed || of < 2) return null;
  return (
    <div
      role="group"
      aria-label="Screens of This Page"
      data-screen-stepper=""
      data-toolbar-obstacle=""
      className="pointer-events-auto absolute bottom-4 z-[var(--z-panel)] flex h-[45px] items-center overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-900"
      style={{ left }}
      onPointerDown={(e) => e.stopPropagation()}
    >
      <HoverCard title="Previous Screen" description="Scroll the page back by one screen.">
        <button
          type="button"
          aria-label="Previous Screen"
          disabled={at === 0}
          onClick={() => step(-1)}
          className={BUTTON}
        >
          <Up />
        </button>
      </HoverCard>
      <span
        aria-live="polite"
        className="min-w-[7.5rem] px-1 text-center text-[13px] font-medium tabular-nums text-slate-700 dark:text-slate-200"
      >
        Screen {at + 1} of {of}
      </span>
      <HoverCard title="Next Screen" description="Scroll the page on by one screen.">
        <button
          type="button"
          aria-label="Next Screen"
          disabled={at === of - 1}
          onClick={() => step(1)}
          className={BUTTON}
        >
          <Down />
        </button>
      </HoverCard>
    </div>
  );
}
