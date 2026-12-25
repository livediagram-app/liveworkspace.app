'use client';

// Set Up Sprint Review's own parts (docs/specs/026-plan/session-tabs.md "Sprint Review"): the Done Range in the set-up's
// Cards and the Presenter in its Outcomes. The range is kept as dates, so a running session's queue holds still.
import { useId, useState } from 'react';
import { doneRangeFrom, type ReviewRangePreset } from '@liveplanner/items';
import type { SessionSetup } from '@liveplanner/project';
import { DateInput } from '@liveplanner/ui';
import { ChoicePills } from '@/components/primitives/ChoicePills';

const LABEL = 'text-[13px] font-semibold text-slate-700 dark:text-slate-200';
const DATE =
  'h-8 rounded-md border border-slate-200 bg-white px-2 text-[13px] tabular-nums dark:border-slate-700 dark:bg-slate-900 dark:[color-scheme:dark]';
// A chip reads pressed while the range starts within this of its date (the dialog's own clock moved on meanwhile).
const NEAR_MS = 60_000;

const DAY_CHIPS: readonly { id: ReviewRangePreset; label: string }[] = [
  { id: '7', label: 'Last 7 Days' },
  { id: '14', label: 'Last 14 Days' },
  { id: '30', label: 'Last 30 Days' },
  { id: 'all', label: 'All Time' },
];

// A moment as a date field's value (local), and back: From is the day's start, To its end.
export const dateValue = (ms: number | undefined): string => {
  if (ms === undefined) return '';
  const d = new Date(ms);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};
export const dayStart = (value: string): number | undefined => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  return m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])).getTime() : undefined;
};
// The day's last millisecond: the next day's start less one, since a day a clock change touches is 23 or 25 hours.
export const dayEnd = (value: string): number | undefined => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  return m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]) + 1).getTime() - 1 : undefined;
};

// The range the set-up keeps: `since` and `until` set, or each dropped when undefined.
export function withRange(
  s: SessionSetup,
  since: number | undefined,
  until: number | undefined,
): SessionSetup {
  const { since: _s, until: _u, ...rest } = s;
  return {
    ...rest,
    ...(since !== undefined ? { since } : {}),
    ...(until !== undefined && (since === undefined || until >= since) ? { until } : {}),
  };
}

// The Done Range, under the Done Stages in the set-up's Cards: chips for since the last review, 7, 14 and 30 days and
// all time, then From and To dates.
export function DoneRangePart({
  setup,
  lastReviewAt,
  onChange,
}: {
  setup: SessionSetup;
  // When the plan's last Sprint Review decided a card, or null (no Since Last Review chip).
  lastReviewAt: number | null;
  onChange: (change: (s: SessionSetup) => SessionSetup) => void;
}) {
  // The dialog's clock, read once as it opens.
  const [now] = useState(() => Date.now());
  const ids = useId();
  const chips = lastReviewAt
    ? [{ id: 'since-last' as const, label: 'Since Last Review' }, ...DAY_CHIPS]
    : DAY_CHIPS;
  const pressed = (preset: string) => {
    if (setup.until !== undefined) return false;
    const from = doneRangeFrom(preset as ReviewRangePreset, now, lastReviewAt);
    if (from === undefined || setup.since === undefined) return from === setup.since;
    return Math.abs(from - setup.since) < NEAR_MS;
  };
  return (
    <div className="flex flex-col gap-2" data-session-done-range="">
      <p className={LABEL}>Done Range</p>
      <ChoicePills
        label="Done Range"
        data="session-range"
        pills={chips}
        pressed={pressed}
        onPick={(preset) =>
          onChange((s) =>
            withRange(s, doneRangeFrom(preset as ReviewRangePreset, now, lastReviewAt), undefined),
          )
        }
      />
      <div className="flex flex-wrap items-center gap-3 text-[13px] text-slate-600 dark:text-slate-300">
        {/* Each label names its box alone, so the box's Clear is never read as part of its name. */}
        <div className="inline-flex items-center gap-1.5">
          <label htmlFor={`${ids}-from`}>From</label>
          <DateInput
            id={`${ids}-from`}
            unstyled
            clearLabel="Clear From"
            className={DATE}
            value={dateValue(setup.since) || undefined}
            onCommit={(day) =>
              onChange((s) => withRange(s, day ? dayStart(day) : undefined, s.until))
            }
          />
        </div>
        <div className="inline-flex items-center gap-1.5">
          <label htmlFor={`${ids}-to`}>To</label>
          <DateInput
            id={`${ids}-to`}
            unstyled
            clearLabel="Clear To"
            className={DATE}
            value={dateValue(setup.until) || undefined}
            onCommit={(day) =>
              onChange((s) => withRange(s, s.since, day ? dayEnd(day) : undefined))
            }
          />
        </div>
        <span className="text-[12px] text-slate-500 dark:text-slate-400">
          By when each card entered its stage.
        </span>
      </div>
    </div>
  );
}

// The Presenter, in the set-up's Outcomes: the assignee, or none.
export function PresenterPart({
  setup,
  onChange,
}: {
  setup: SessionSetup;
  onChange: (change: (s: SessionSetup) => SessionSetup) => void;
}) {
  return (
    <div className="flex flex-col gap-2" data-session-presenter="">
      <p className={LABEL}>Presenter</p>
      <ChoicePills
        label="Presenter"
        data="session-presenter"
        pills={[
          { id: 'assignee', label: 'Assignee' },
          { id: 'none', label: 'None' },
        ]}
        pressed={(p) => (p === 'none') === (setup.presenter === 'none')}
        onPick={(p) =>
          onChange((s) => {
            const { presenter: _p, ...rest } = s;
            return p === 'none' ? { ...rest, presenter: 'none' } : rest;
          })
        }
      />
      <p className="text-[12px] text-slate-500 dark:text-slate-400">
        Each card’s assignee presents it; the facilitator can name someone else for a card.
      </p>
    </div>
  );
}
