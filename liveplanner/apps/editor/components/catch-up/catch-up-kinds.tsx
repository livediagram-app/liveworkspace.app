'use client';

// How each kind of change looks in Catch Up (docs/specs/026-plan/catch-up.md "The keys", "The chart"): its icon, its
// block's colours on the chart and the tint its row's tile and single card wear. Every kind has an icon of its own, so
// colour is never the only sign; in dark mode each is its lighter tint with dark text.
import { lucideGlyph } from '@liveworkspace/ui';
import {
  lucideCalendarClock,
  lucideCircleCheck,
  lucideFlag,
  lucideMessageCircle,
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
  discussed: lucideGlyph(lucideMessageCircle, 12),
  other: lucideGlyph(lucidePencil, 12),
};

/** A block, and its key's mark. */
export const KIND_BLOCK: Readonly<Record<CatchUpGroupId, string>> = {
  overdue: 'bg-rose-700 text-white dark:bg-rose-300 dark:text-rose-950',
  back: 'bg-amber-400 text-amber-950 dark:bg-amber-300',
  finished: 'bg-emerald-700 text-white dark:bg-emerald-300 dark:text-emerald-950',
  new: 'bg-brand-700 text-white dark:bg-brand-300 dark:text-brand-950',
  discussed: 'bg-sky-700 text-white dark:bg-sky-300 dark:text-sky-950',
  other:
    'border border-slate-400 bg-white text-slate-700 dark:border-slate-500 dark:bg-slate-300 dark:text-slate-950',
};

/** A row's icon tile, and the band over a single change. */
export const KIND_TINT: Readonly<Record<CatchUpGroupId, string>> = {
  overdue: 'bg-rose-100 text-rose-800 dark:bg-rose-300 dark:text-rose-950',
  back: 'bg-amber-100 text-amber-900 dark:bg-amber-300 dark:text-amber-950',
  finished: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-300 dark:text-emerald-950',
  new: 'bg-brand-100 text-brand-800 dark:bg-brand-300 dark:text-brand-950',
  discussed: 'bg-sky-100 text-sky-800 dark:bg-sky-300 dark:text-sky-950',
  other: 'bg-slate-100 text-slate-700 dark:bg-slate-300 dark:text-slate-950',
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
