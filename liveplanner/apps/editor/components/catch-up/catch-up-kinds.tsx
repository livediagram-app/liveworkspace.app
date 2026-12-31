'use client';

// How each kind of change looks in Catch Up (docs/specs/026-plan/catch-up.md "The keys", "The chart"): its icon, its
// block's colours on the chart and the tint its row's tile and single card wear. Every kind has an icon of its own, so
// colour is never the only sign; in dark mode each is its lighter tint with dark text, other staying a dim
// outlined block.
import { lucideGlyph } from '@liveworkspace/ui';
import {
  lucideCalendarClock,
  lucideCircleCheck,
  lucideFlag,
  lucideMessageSquare,
  lucidePencil,
  lucideSquarePlus,
  lucideUndo2,
} from '@liveworkspace/icons/lucide';
import type { CatchUpGroupId, CatchUpNote } from '@liveplanner/items';

const FlagIcon = lucideGlyph(lucideFlag, 12);

export const KIND_ICON: Readonly<Record<CatchUpGroupId, ReturnType<typeof lucideGlyph>>> = {
  overdue: lucideGlyph(lucideCalendarClock, 12),
  back: lucideGlyph(lucideUndo2, 12),
  finished: lucideGlyph(lucideCircleCheck, 12),
  new: lucideGlyph(lucideSquarePlus, 12),
  discussed: lucideGlyph(lucideMessageSquare, 12),
  other: lucideGlyph(lucidePencil, 12),
};

/** A block on the chart. */
export const KIND_BLOCK: Readonly<Record<CatchUpGroupId, string>> = {
  overdue: 'bg-rose-600 text-white dark:bg-rose-300 dark:text-rose-950',
  back: 'bg-amber-700 text-white dark:bg-amber-300 dark:text-amber-950',
  finished: 'bg-emerald-700 text-white dark:bg-emerald-300 dark:text-emerald-950',
  new: 'bg-brand-700 text-white dark:bg-brand-300 dark:text-brand-950',
  discussed: 'bg-sky-700 text-white dark:bg-sky-300 dark:text-sky-950',
  other:
    'border border-slate-400 bg-white text-slate-700 dark:border-slate-600 dark:bg-slate-700/40 dark:text-slate-300',
};

/** A key's icon, in its kind's colour. */
export const KIND_TEXT: Readonly<Record<CatchUpGroupId, string>> = {
  overdue: 'text-rose-700 dark:text-rose-300',
  back: 'text-amber-800 dark:text-amber-300',
  finished: 'text-emerald-700 dark:text-emerald-300',
  new: 'text-brand-700 dark:text-brand-300',
  discussed: 'text-sky-700 dark:text-sky-300',
  other: 'text-slate-600 dark:text-slate-300',
};

/** A row's icon tile, and the band over a single change. */
export const KIND_TINT: Readonly<Record<CatchUpGroupId, string>> = {
  overdue:
    'border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-400/30 dark:bg-rose-400/15 dark:text-rose-300',
  back: 'border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-400/30 dark:bg-amber-400/15 dark:text-amber-300',
  finished:
    'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-400/30 dark:bg-emerald-400/15 dark:text-emerald-300',
  new: 'border-brand-200 bg-brand-50 text-brand-700 dark:border-brand-400/30 dark:bg-brand-400/15 dark:text-brand-300',
  discussed:
    'border-sky-200 bg-sky-50 text-sky-700 dark:border-sky-400/30 dark:bg-sky-400/15 dark:text-sky-300',
  other:
    'border-slate-300 bg-slate-100 text-slate-700 dark:border-slate-600 dark:bg-slate-700/40 dark:text-slate-300',
};

/** The icon for what happened to one card: its kind's, a flag for a flagged one. */
export function NoteIcon({
  kind,
  note,
  size,
}: {
  kind: CatchUpGroupId;
  note: CatchUpNote;
  size: number;
}) {
  const Icon = note.kind === 'flagged' ? FlagIcon : KIND_ICON[kind];
  return <Icon size={size} aria-hidden />;
}
