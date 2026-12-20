'use client';
// The breakpoint switch in the site toolbar (docs/specs/004-interface-design/site-editor.md "The canvas"): Desktop,
// Tablet and Phone as one segmented control, each with its device's icon, the one shown pressed. A radio group: Tab
// lands on the pressed one and the arrow keys move between them; 1, 2 and 3 work from anywhere on the canvas
// (useSiteKeys). Named on a desktop, icons alone on a phone, each named in its hover card.
import { useRef, type KeyboardEvent } from 'react';
import { lucideMonitor, lucideSmartphone, lucideTablet } from '@liveworkspace/icons/lucide';
import { HoverCard, lucideGlyph } from '@livesite/ui';
import { BREAKPOINT_WIDTHS, type Breakpoint } from '@livesite/design/site';
import { FRAME_LABEL, switchFrame } from './site-frame';
import { useSiteEditor } from './site-editor-store';

const ICONS: Record<Breakpoint, ReturnType<typeof lucideGlyph>> = {
  desktop: lucideGlyph(lucideMonitor, 16),
  tablet: lucideGlyph(lucideTablet, 16),
  phone: lucideGlyph(lucideSmartphone, 16),
};
const ORDER: readonly Breakpoint[] = ['desktop', 'tablet', 'phone'];
const KEY: Record<Breakpoint, string> = { desktop: '1', tablet: '2', phone: '3' };

export function SiteFrameSwitch({ labelled }: { labelled: boolean }) {
  const shown = useSiteEditor((s) => s.breakpoint);
  const group = useRef<HTMLDivElement>(null);
  const onKeyDown = (e: KeyboardEvent) => {
    const step =
      e.key === 'ArrowRight' || e.key === 'ArrowDown'
        ? 1
        : e.key === 'ArrowLeft' || e.key === 'ArrowUp'
          ? -1
          : 0;
    if (!step) return;
    e.preventDefault();
    const next = ORDER[(ORDER.indexOf(shown) + step + ORDER.length) % ORDER.length]!;
    switchFrame(next);
    group.current?.querySelector<HTMLButtonElement>(`[data-frame="${next}"]`)?.focus();
  };
  return (
    <div
      ref={group}
      role="radiogroup"
      aria-label="Breakpoint"
      data-site-frame-switch=""
      onKeyDown={onKeyDown}
      className="flex h-9 shrink-0 items-center gap-0.5 rounded-lg bg-slate-100 p-0.5 dark:bg-slate-800"
    >
      {ORDER.map((bp) => {
        const on = bp === shown;
        const Icon = ICONS[bp];
        return (
          <HoverCard
            key={bp}
            title={`${FRAME_LABEL[bp]} ${BREAKPOINT_WIDTHS[bp]}`}
            description={`Show the page at ${FRAME_LABEL[bp]} width, and edit at it. Shortcut: ${KEY[bp]}.`}
          >
            <button
              type="button"
              role="radio"
              aria-checked={on}
              aria-label={FRAME_LABEL[bp]}
              tabIndex={on ? 0 : -1}
              data-frame={bp}
              onClick={() => switchFrame(bp)}
              className={`touch-target-packed relative flex h-8 cursor-pointer items-center justify-center gap-1.5 rounded-md text-sm font-medium transition-[background-color,color,box-shadow] duration-micro focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-brand-600 active:scale-[0.97] motion-reduce:active:scale-100 ${
                labelled ? 'px-2.5' : 'w-9'
              } ${
                on
                  ? 'bg-white text-slate-900 shadow-sm shadow-slate-900/10 dark:bg-slate-600 dark:text-white dark:shadow-slate-950/40'
                  : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
              }`}
            >
              <Icon />
              {labelled ? (
                <span className="text-optical-line whitespace-nowrap">{FRAME_LABEL[bp]}</span>
              ) : null}
            </button>
          </HoverCard>
        );
      })}
    </div>
  );
}
