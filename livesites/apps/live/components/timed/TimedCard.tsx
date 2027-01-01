'use client';
// One timed change (docs/specs/040-publishing/timed-changes.md "What people see"): an icon and a few words for its
// state, what it means and what to press, the same in the Publish panel, on the canvas and on the dashboard. Never
// colour alone; the presses are the shortcuts' own links, a full tap tall on a touch screen.
import { lucideGlyph } from '@livesites/ui';
import {
  lucideCalendarClock,
  lucideCircleAlert,
  lucideMegaphone,
  lucideTriangleAlert,
} from '@liveworkspace/icons/lucide';
import { localZone, useMinuteClock } from '@liveworkspace/automations-ui/screen-clock';
import type { TimedChange } from '@livesites/api-schema/publish';
import { ShortcutLink } from '@/components/shortcuts/ShortcutCard';
import { useTimedActs } from './useTimedActs';
import { ACT_LABEL, cardWords, type CardAct, type CardTone } from './timed-words';

const LOOK: Readonly<Record<CardTone, { tile: string; Glyph: ReturnType<typeof lucideGlyph> }>> = {
  on: {
    tile: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-200',
    Glyph: lucideGlyph(lucideMegaphone, 16),
  },
  quiet: {
    tile: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300',
    Glyph: lucideGlyph(lucideCalendarClock, 16),
  },
  warning: {
    tile: 'bg-amber-100 text-amber-900 dark:bg-amber-500/20 dark:text-amber-200',
    Glyph: lucideGlyph(lucideTriangleAlert, 16),
  },
  error: {
    tile: 'bg-red-100 text-red-800 dark:bg-red-500/20 dark:text-red-200',
    Glyph: lucideGlyph(lucideCircleAlert, 16),
  },
};

/** `leaves`: the presses this place has no use for (See in History, away from the panel). */
export function TimedCard({
  change,
  leaves = NONE,
}: {
  change: TimedChange;
  leaves?: readonly CardAct[];
}) {
  const now = useMinuteClock();
  const words = cardWords(change, now);
  const acts = useTimedActs(change);
  const { tile, Glyph } = LOOK[words.tone];
  const zone = change.timeZone === localZone() ? null : change.timeZone;
  const shown = acts.can ? words.acts.filter((a) => !leaves.includes(a)) : [];
  return (
    <div data-timed-card={change.state} className="flex items-start gap-3">
      <span aria-hidden className={`grid size-8 shrink-0 place-items-center rounded-lg ${tile}`}>
        <Glyph />
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-xs font-medium text-slate-600 dark:text-slate-300">
          {change.name}
        </p>
        <p className="text-[13px] font-semibold leading-5 text-pretty text-slate-900 dark:text-slate-50">
          {words.title}
        </p>
        {words.line ? (
          <p className="text-xs leading-[18px] text-pretty text-slate-600 dark:text-slate-300">
            {words.line}
            {zone ? ` Times are ${zone}.` : ''}
          </p>
        ) : null}
        {shown.length ? (
          <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-2">
            {shown.map((a) => (
              <ShortcutLink
                key={a}
                label={ACT_LABEL[a]}
                busy={acts.busy(a)}
                onSelect={() => acts.act(a)}
              />
            ))}
            {acts.rule && !shown.includes('changeWords') && !shown.includes('pick') ? (
              <span className="ml-auto flex">
                <ShortcutLink label="Change" onSelect={acts.edit} />
              </span>
            ) : null}
          </div>
        ) : null}
        {acts.error ? (
          <p role="alert" className="mt-1.5 text-xs text-red-700 dark:text-red-300">
            {acts.error}
          </p>
        ) : null}
      </div>
    </div>
  );
}
const NONE: readonly CardAct[] = [];
