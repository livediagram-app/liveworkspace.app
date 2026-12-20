'use client';
// Theme and Shuffle, closing the site's category bar (docs/specs/004-interface-design/site-editor.md "The category
// bar"): tinted, named while the bar is. Theme is a category of the bar's own (its flyout, ThemeFlyout), opened and
// closed by the bar's hover intent and presses as a kind's button is; Shuffle is one press. Left and Right carry on
// the bar's walk from More.
import { useRef, type KeyboardEvent } from 'react';
import { lucidePalette, lucideShuffle } from '@liveworkspace/icons/lucide';
import { lucideGlyph } from '@livesite/ui';
import type { CategoryBarState } from '@liveworkspace/workbench/components/palette/CategoryBar';
import type { SiteBarCategory } from './site-bar-categories';
import { GLYPH_BUTTON_PX } from './site-bar-model';

const ThemeIcon = lucideGlyph(lucidePalette, 18);
const ShuffleIcon = lucideGlyph(lucideShuffle, 18);

const TINT =
  'bg-brand-50 text-brand-800 hover:bg-brand-100 dark:bg-brand-500/15 dark:text-brand-100 dark:hover:bg-brand-500/25';
const OPEN = 'bg-brand-100 text-brand-700 dark:bg-brand-500/25 dark:text-brand-50';

/** Moves the focus along the bar's buttons from `from` by `step`, More and the kinds included. */
function walk(from: HTMLElement, step: number) {
  const bar = from.closest('[data-site-bar-card]');
  if (!bar) return;
  const stops = [...bar.querySelectorAll<HTMLElement>('[data-category-bar-button]')];
  const at = stops.indexOf(from);
  stops[(at + step + stops.length) % stops.length]?.focus();
}

const onWalk = (e: KeyboardEvent<HTMLButtonElement>) => {
  const step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
  if (!step) return false;
  e.preventDefault();
  walk(e.currentTarget, step);
  return true;
};

export function SiteBarTrailing({
  bar,
  theme,
  labels,
  onShuffle,
}: {
  bar: CategoryBarState<SiteBarCategory>;
  theme: SiteBarCategory;
  labels: boolean;
  // Absent for anyone who may not change the theme (a Participant).
  onShuffle?: (() => void) | undefined;
}) {
  const pressedBy = useRef<string | null>(null);
  const open = bar.isOpen(theme.id);
  const shape = labels ? 'gap-1.5 pl-2 pr-2.5' : 'w-9 justify-center phone:w-11';
  const base = `relative flex h-9 shrink-0 cursor-pointer touch-target-y items-center rounded-lg text-[13px] font-medium leading-none transition ${shape}`;
  // What a button saves drawn as a glyph alone, for the bar's measure (useSiteBarFold), read while it is named.
  const saving = (el: HTMLElement | null) => {
    if (el && labels)
      el.dataset.glyphSaving = String(Math.max(0, el.offsetWidth - GLYPH_BUTTON_PX));
  };
  return (
    <>
      <button
        ref={(el) => {
          saving(el);
          if (el) bar.buttons.current.set(theme.id, el);
          else bar.buttons.current.delete(theme.id);
        }}
        type="button"
        data-category-bar-button=""
        data-site-bar-trailing=""
        aria-label="Theme"
        aria-haspopup="dialog"
        aria-expanded={open}
        onPointerDown={(e) => {
          pressedBy.current = e.pointerType;
        }}
        onClick={(e) => {
          const keyboard = e.detail === 0;
          const toggles = keyboard || pressedBy.current === 'touch' || pressedBy.current === 'pen';
          pressedBy.current = null;
          if (open && toggles) bar.close(false);
          else bar.open(theme, keyboard);
        }}
        onPointerEnter={(e) => {
          if (e.pointerType === 'mouse') bar.hoverButton(theme);
        }}
        onPointerLeave={(e) => {
          if (e.pointerType === 'mouse') bar.leave();
        }}
        onKeyDown={(e) => {
          if (onWalk(e)) return;
          if (e.key === 'ArrowDown') {
            e.preventDefault();
            bar.open(theme, true);
          }
        }}
        onFocus={bar.focused}
        className={`${base} ${open ? OPEN : TINT}`}
      >
        <span aria-hidden className="flex h-[18px] w-[18px] items-center justify-center">
          <ThemeIcon />
        </span>
        {labels ? <span>Theme</span> : null}
        <span
          aria-hidden
          className={`absolute inset-x-2.5 -bottom-0.5 h-0.5 rounded-full bg-brand-500 transition-opacity duration-micro ${open ? 'opacity-100' : 'opacity-0'}`}
        />
      </button>
      {onShuffle ? (
        <button
          ref={saving}
          type="button"
          data-category-bar-button=""
          data-site-bar-trailing=""
          aria-label="Shuffle"
          aria-description="A fresh look, keeping what you have locked. Shift+S. Undo brings the last one back."
          onClick={onShuffle}
          onKeyDown={onWalk}
          onFocus={bar.focused}
          className={`${base} ${TINT}`}
        >
          <span aria-hidden className="flex h-[18px] w-[18px] items-center justify-center">
            <ShuffleIcon />
          </span>
          {labels ? <span>Shuffle</span> : null}
        </button>
      ) : null}
    </>
  );
}
