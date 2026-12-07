'use client';

// The public roadmap's shared pieces (docs/specs/026-plan/public-roadmap.md "What a visitor sees"): the box every card,
// column and panel is drawn in (the tab's finish reshapes `form-box`, forms.css), the buttons in the roadmap's accent,
// the glyphs, and the wrapper that carries the roadmap's look into a dialog, whose panel is portalled out of the page.
import type { ReactNode } from 'react';
import type { FormLook } from '@liveplanner/project';
import { lucideGlyph } from '@liveplanner/ui';
import {
  lucideArrowUpDown,
  lucideCalendar,
  lucideCheck,
  lucideChevronLeft,
  lucideChevronRight,
  lucideChevronUp,
  lucideColumns3,
  lucideLightbulb,
  lucideLink,
  lucideList,
  lucideSearch,
  lucideSend,
  lucideX,
} from '@liveworkspace/icons/lucide';
import { formLookProps } from '@/components/forms/form-look';

export const Glyph = {
  up: lucideGlyph(lucideChevronUp, 16),
  upLarge: lucideGlyph(lucideChevronUp, 18),
  idea: lucideGlyph(lucideLightbulb, 16),
  ideaLarge: lucideGlyph(lucideLightbulb, 20),
  search: lucideGlyph(lucideSearch, 16),
  clear: lucideGlyph(lucideX, 14),
  board: lucideGlyph(lucideColumns3, 16),
  list: lucideGlyph(lucideList, 16),
  sort: lucideGlyph(lucideArrowUpDown, 14),
  link: lucideGlyph(lucideLink, 16),
  prev: lucideGlyph(lucideChevronLeft, 18),
  next: lucideGlyph(lucideChevronRight, 18),
  calendar: lucideGlyph(lucideCalendar, 14),
  check: lucideGlyph(lucideCheck, 14),
  send: lucideGlyph(lucideSend, 16),
};

/** A box in the tab's finish: white or dark, a neutral outline the finish may redraw. */
export const SURFACE =
  'form-box form-ink border border-slate-200 bg-white dark:border-slate-700/80 dark:bg-slate-900';

/** The page's one filled button: the roadmap's accent. */
export const ACCENT_BUTTON =
  'inline-flex cursor-pointer items-center justify-center gap-2 rounded-lg bg-[var(--form-accent)] font-semibold text-[var(--form-on-accent)] shadow-sm transition-[filter,transform] hover:brightness-110 active:scale-[0.98] disabled:cursor-wait disabled:opacity-70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--form-accent)] focus-visible:ring-offset-2 dark:focus-visible:ring-offset-slate-900';

/** A quiet button on a box. */
export const QUIET_BUTTON =
  'inline-flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white font-medium text-slate-700 transition-colors hover:border-[color-mix(in_srgb,var(--form-accent)_55%,transparent)] hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--form-accent)] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:text-white';

/** The accent as a soft wash, for a picked pill or a header band. */
export const ACCENT_WASH = 'bg-[color-mix(in_srgb,var(--form-accent)_14%,transparent)]';

/** A colour for a dot or bar: the column's own, else the accent. */
export const dotColor = (color: string | null | undefined): string => color ?? 'var(--form-accent)';

/** The roadmap's look on a dialog's contents (its panel is portalled out of the page, so the page's variables do not
 *  reach it). */
export function LookScope({
  look,
  className = '',
  children,
}: {
  look: FormLook;
  className?: string;
  children: ReactNode;
}) {
  const props = formLookProps(look);
  return (
    <div {...props} style={props.style} className={className}>
      {children}
    </div>
  );
}

/** A coloured dot. */
export function Dot({
  color,
  className = '',
}: {
  color: string | null | undefined;
  className?: string;
}) {
  return (
    <span
      aria-hidden
      className={`inline-block size-2 shrink-0 rounded-full ${className}`}
      style={{ background: dotColor(color) }}
    />
  );
}
