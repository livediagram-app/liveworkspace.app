'use client';
// The Preview's date (docs/specs/040-publishing/timed-changes.md "What people see"): which day is shown and what is up
// on it, a slider a day at a time (Page Up and Page Down go to the next change), a date picker, and As It's Live or
// With My Edits. Over the page above the Preview's bar; on a phone its button opens the same in a sheet.
import { useId, useState } from 'react';
import { DateInput, ResponsivePopover, useMediaQuery } from '@liveworkspace/ui';
import { lucideGlyph } from '@livesites/ui';
import { lucideCalendarClock } from '@liveworkspace/icons/lucide';
import { clockMoment, localDay } from '@liveworkspace/automations';
import { localZone } from '@liveworkspace/automations-ui/screen-clock';
import { dateFormat } from '@liveworkspace/ui/date-format';
import type { TimedChange } from '@livesites/api-schema/publish';
import { DAY_MS, nextTurn } from '@/components/timed/timed-words';
import type { PreviewOf } from './usePreviewDay';

const DayIcon = lucideGlyph(lucideCalendarClock, 14);
const LONG_DAY = dateFormat({ weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
const AND = new Intl.ListFormat('en-GB');
/** How far ahead the slider goes: past the last thing to happen, and a month at least. */
const AHEAD_DAYS = 31;
const NOON = 12 * 60;

/** "Thursday 24 December 2026 · Closed for the Holidays is showing". */
export function dayWords(moment: number, up: readonly TimedChange[], locale?: string): string {
  const day = LONG_DAY.format(moment, locale);
  if (!up.length) return `${day} · No timed changes showing`;
  return `${day} · ${AND.format(up.map((c) => c.name))} ${up.length === 1 ? 'is' : 'are'} showing`;
}

export type PreviewDayProps = {
  timed: readonly TimedChange[];
  up: readonly TimedChange[];
  moment: number;
  onMoment: (at: number) => void;
  of: PreviewOf;
  onOf: (of: PreviewOf) => void;
  missing: boolean;
  now: number;
};

export function PreviewDay(props: PreviewDayProps) {
  const { moment, up } = props;
  const wide = useMediaQuery('(min-width: 640px)');
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const titleId = useId();
  const words = dayWords(moment, up);
  if (wide)
    return (
      <div className="pointer-events-none fixed inset-x-0 bottom-13 z-10 flex justify-center px-3">
        <section
          aria-label="Preview Date"
          data-preview-day=""
          className="pointer-events-auto flex w-[min(40rem,100%)] flex-col gap-2.5 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-lg dark:border-slate-700 dark:bg-slate-900"
        >
          <DayControls {...props} words={words} />
        </section>
      </div>
    );
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-13 z-10 flex justify-center px-3">
      <button
        type="button"
        data-preview-day=""
        aria-haspopup="dialog"
        aria-expanded={anchor !== null}
        onClick={(e) => setAnchor(e.currentTarget)}
        className="pointer-events-auto flex min-h-11 max-w-full cursor-pointer items-center gap-2 rounded-full border border-slate-200 bg-white px-4 text-left text-xs font-medium text-slate-900 shadow-lg outline-none focus-visible:ring-2 focus-visible:ring-brand-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-50"
      >
        <DayIcon aria-hidden />
        <span className="text-optical-line min-w-0 truncate">{words}</span>
      </button>
      {anchor ? (
        <ResponsivePopover open anchor={anchor} titleId={titleId} onClose={() => setAnchor(null)}>
          <h2 id={titleId} className="mb-3 text-sm font-bold text-slate-900 dark:text-slate-50">
            Preview Date
          </h2>
          <div className="flex flex-col gap-3">
            <DayControls {...props} words={words} />
          </div>
        </ResponsivePopover>
      ) : null}
    </div>
  );
}

function DayControls({
  timed,
  moment,
  onMoment,
  of,
  onOf,
  missing,
  now,
  words,
}: PreviewDayProps & { words: string }) {
  const id = useId();
  const zone = localZone();
  const start = Math.min(now, moment);
  const last = Math.max(
    now + AHEAD_DAYS * DAY_MS,
    moment,
    ...timed.flatMap((c) => [c.until ?? 0, c.from ?? 0]),
  );
  const days = Math.ceil((last - start) / DAY_MS) + 1;
  const at = Math.round((moment - start) / DAY_MS);
  const jump = (back: boolean) => {
    const turn = nextTurn(timed, moment, back);
    // A minute in, so what goes up then is up.
    if (turn !== null) onMoment(turn + 60_000);
  };
  return (
    <>
      <p
        role="status"
        className="text-[13px] font-semibold text-pretty text-slate-900 dark:text-slate-50"
      >
        {words}
      </p>
      <div className="flex items-center gap-3">
        <label htmlFor={id} className="sr-only">
          Day
        </label>
        <input
          id={id}
          type="range"
          min={0}
          max={days}
          step={1}
          value={at}
          aria-valuetext={words}
          onChange={(e) => onMoment(start + Number(e.target.value) * DAY_MS)}
          onKeyDown={(e) => {
            if (e.key !== 'PageUp' && e.key !== 'PageDown') return;
            e.preventDefault();
            jump(e.key === 'PageDown');
          }}
          className="h-11 min-w-0 flex-1 cursor-pointer accent-brand-700 outline-none focus-visible:ring-2 focus-visible:ring-brand-500 sm:h-7 dark:accent-brand-400"
        />
        <div className="w-36 shrink-0">
          <DateInput
            compact
            aria-label="Date"
            className="h-9 rounded-lg"
            value={localDay(moment, zone)}
            clearable={false}
            onCommit={(on) => on && onMoment(clockMoment(on, NOON, zone))}
          />
        </div>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div
          role="group"
          aria-label="What to Show"
          className="flex rounded-lg bg-slate-100 p-0.5 dark:bg-slate-800"
        >
          {(
            [
              ['live', 'As It’s Live'],
              ['edits', 'With My Edits'],
            ] as const
          ).map(([value, label]) => (
            <button
              key={value}
              type="button"
              aria-pressed={of === value}
              onClick={() => onOf(value)}
              className={`min-h-10 cursor-pointer rounded-md px-3 text-xs font-medium outline-none focus-visible:ring-2 focus-visible:ring-brand-500 sm:min-h-7 ${
                of === value
                  ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-600 dark:text-white'
                  : 'text-slate-700 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        <p className="text-xs text-pretty text-slate-600 dark:text-slate-300">
          {missing
            ? 'Nothing is published yet, so this is your page with your edits.'
            : 'Each timed change is outlined.'}
        </p>
      </div>
    </>
  );
}
