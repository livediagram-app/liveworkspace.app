'use client';

import { useState } from 'react';
import { type CourseAudience, type CourseResponse } from '@liveknowledge/api-schema';
import { Button, DateInput } from '@liveknowledge/ui';
import { useKnowledgePeople } from '@/components/knowledge/usePageKnowledge';
import { audienceNote, canPick } from './audience-choices';
import { SmallTickIcon } from './course-icons';
import { CARD, CARD_LINE, CARD_TITLE, type Change } from './course-build-parts';

const AUDIENCE_CHOICES: { value: CourseAudience; label: string }[] = [
  { value: 'everyone', label: 'Everyone in the Team' },
  { value: 'people', label: 'Chosen People' },
  { value: 'organisation', label: 'The Whole Organisation' },
];

export function Learners({
  data,
  busy,
  change,
  onRemind,
}: {
  data: CourseResponse;
  busy: boolean;
  change: Change;
  onRemind: () => void;
}) {
  const { course } = data;
  const { people } = useKnowledgePeople();
  const [audience, setAudience] = useState<CourseAudience>(course.audience);
  const [chosen, setChosen] = useState<string[]>(course.people ?? []);
  const saved = course.people ?? [];
  const chosenChanged =
    course.audience !== 'people' ||
    chosen.length !== saved.length ||
    chosen.some((id) => !saved.includes(id));
  const due = course.dueAt ? localDay(course.dueAt) : undefined;
  const open = course.state === 'open';

  return (
    <div className="flex flex-col gap-4">
      <section className={CARD} aria-labelledby="learners-who">
        <h3 id="learners-who" className={CARD_TITLE}>
          Who It’s For
        </h3>
        <div
          className="mt-4 flex flex-col gap-2"
          role="radiogroup"
          aria-labelledby="learners-who"
          aria-describedby={audienceNote(data.audiences) ? 'learners-who-note' : undefined}
        >
          {AUDIENCE_CHOICES.map(({ value, label }) => {
            const on = audience === value;
            // Greyed, not hidden, when this Editor may not pick it; the course's own choice always stays pickable.
            const allowed =
              value === 'people' || value === course.audience || canPick(data.audiences, value);
            return (
              <button
                key={value}
                type="button"
                role="radio"
                aria-checked={on}
                aria-disabled={!allowed || undefined}
                disabled={busy}
                onClick={() => {
                  if (!allowed) return;
                  setAudience(value);
                  // Chosen People waits for its people; the others save at once.
                  if (value !== 'people') change({ audience: value });
                }}
                className={`flex items-center gap-3 rounded-xl border px-4 py-3 text-left motion-safe:transition-colors motion-safe:duration-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600 ${!allowed ? 'cursor-not-allowed border-dashed border-slate-200 opacity-55 dark:border-slate-700' : on ? 'border-brand-500 bg-brand-50/70 dark:border-brand-400 dark:bg-brand-500/10' : 'border-slate-200 hover:border-slate-300 hover:bg-slate-50 dark:border-slate-700 dark:hover:border-slate-600 dark:hover:bg-slate-800/60'}`}
              >
                <RadioDot on={on} />
                <span className="text-[14px] font-semibold text-slate-900 dark:text-slate-50">
                  {label}
                </span>
              </button>
            );
          })}
        </div>
        {audienceNote(data.audiences) ? (
          <p
            id="learners-who-note"
            className="mt-2 text-[12.5px] leading-snug text-slate-500 dark:text-slate-400"
          >
            {audienceNote(data.audiences)}
          </p>
        ) : null}
        {audience === 'people' ? (
          <div className="mt-5">
            <p className="text-[13px] font-semibold text-slate-800 dark:text-slate-100">
              People in this team
            </p>
            <ul className="mt-2 flex max-h-72 flex-col gap-0.5 overflow-y-auto">
              {people.map((p) => {
                const on = chosen.includes(p.id);
                return (
                  <li key={p.id}>
                    <button
                      type="button"
                      role="checkbox"
                      aria-checked={on}
                      onClick={() =>
                        setChosen((c) => (on ? c.filter((x) => x !== p.id) : [...c, p.id]))
                      }
                      className="flex min-h-9 w-full items-center gap-3 rounded-lg px-2 text-left text-[14px] text-slate-800 hover:bg-slate-50 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand-600 dark:text-slate-100 dark:hover:bg-slate-800/60"
                    >
                      <span
                        aria-hidden
                        className={`flex size-4 shrink-0 items-center justify-center rounded border ${on ? 'border-brand-700 bg-brand-700 text-white dark:border-brand-600 dark:bg-brand-600' : 'border-slate-300 dark:border-slate-600'}`}
                      >
                        {on ? <SmallTickIcon /> : null}
                      </span>
                      {p.name}
                    </button>
                  </li>
                );
              })}
            </ul>
            <div className="mt-3 flex items-center justify-between gap-3">
              <span className="text-[12.5px] text-slate-500 tabular-nums dark:text-slate-400">
                {chosen.length} chosen
              </span>
              <Button
                variant="primary"
                size="xs"
                disabled={busy || chosen.length === 0 || !chosenChanged}
                onClick={() => change({ audience: 'people', people: chosen })}
              >
                {chosenChanged ? 'Save Chosen People' : 'Saved'}
              </Button>
            </div>
          </div>
        ) : null}
      </section>
      <div className="flex flex-col gap-5">
        <section className={CARD} aria-labelledby="learners-due">
          <h3 id="learners-due" className={CARD_TITLE}>
            Due
          </h3>
          <p className={CARD_LINE}>After it, anyone who hasn’t passed shows as Overdue.</p>
          <div className="mt-3 flex items-center gap-2">
            <DateInput
              aria-labelledby="learners-due"
              className="max-w-48"
              value={due}
              onCommit={(day) =>
                // The end of the chosen day where the Editor is, so "due Friday" means all of Friday.
                change({ dueAt: day ? new Date(`${day}T23:59:59`).getTime() : null })
              }
            />
            {course.dueAt ? (
              <Button
                variant="ghost"
                size="xs"
                disabled={busy}
                onClick={() => change({ dueAt: null })}
              >
                No Due Date
              </Button>
            ) : null}
          </div>
        </section>
        <section className={CARD} aria-labelledby="learners-inbox">
          <div className="flex items-start gap-4">
            <div className="min-w-0 flex-1">
              <h3 id="learners-inbox" className={CARD_TITLE}>
                In Their Inbox
              </h3>
              <p className={CARD_LINE}>
                {open
                  ? 'Everyone it’s for has it in their Inbox until they pass. Remind asks again, once a day at most.'
                  : 'Open it to learners and it goes to the Inbox of everyone it’s for.'}
              </p>
            </div>
            <Button variant="secondary" size="sm" disabled={busy || !open} onClick={onRemind}>
              Remind
            </Button>
          </div>
          <dl className="mt-4 grid grid-cols-3 gap-2 border-t border-slate-100 pt-4 dark:border-slate-800">
            {(
              [
                ['For', course.counts.assigned],
                ['Started', course.counts.started],
                ['Passed', course.counts.passed],
              ] as const
            ).map(([label, n]) => (
              <div key={label}>
                <dt className="text-[12px] text-slate-500 dark:text-slate-400">{label}</dt>
                <dd className="text-[18px] font-semibold text-slate-900 tabular-nums dark:text-slate-50">
                  {n}
                </dd>
              </div>
            ))}
          </dl>
        </section>
      </div>
    </div>
  );
}

/** A day as `YYYY-MM-DD` where the person is (not UTC, which would move a late-evening date a day on). */
function localDay(at: number): string {
  const d = new Date(at);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function RadioDot({ on }: { on: boolean }) {
  return (
    <span
      aria-hidden
      className={`grid size-4 shrink-0 place-items-center rounded-full border ${on ? 'border-brand-600 dark:border-brand-400' : 'border-slate-300 dark:border-slate-600'}`}
    >
      {on ? <span className="size-2 rounded-full bg-brand-600 dark:bg-brand-400" /> : null}
    </span>
  );
}
