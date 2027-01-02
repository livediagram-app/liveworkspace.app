'use client';
import { Tooltip } from '@liveworkspace/ui';

import { bringUp, type Reminder } from '@livemanage/people';
import type { ReactNode } from 'react';
import { longDay, shortMonth } from '@/lib/person/dates';
import {
  drafts,
  finished,
  gistOf,
  nextCatchup,
  nextTitle,
  openActions,
} from '@/lib/person/reading';
import { track } from '@/lib/telemetry';
import { ActionRows } from './ActionRows';
import { PrepareWithAi } from './AiDraft';
import { Card, Face, FEELINGS, IconBox, Press, tintClass } from './bits';
import { useCan, usePersonPage } from './context';
import * as Icon from './icons';

const SHOWN = 3;

const Part = ({ title, children }: { title: string; children: ReactNode }) => (
  <div className="flex min-w-0 flex-col gap-3">
    <h3 className="text-[13px] leading-tight font-semibold text-muted">{title}</h3>
    {children}
  </div>
);

/** What was said last time, tinted by how it felt. */
function LastTime() {
  const { person } = usePersonPage();
  const last = finished(person)[0]?.record;
  if (!last) return null;
  const gist = gistOf(last);
  return (
    <div
      className={`flex items-start gap-2.5 rounded-xl px-3.5 py-3 ${last.sentiment ? tintClass(FEELINGS[last.sentiment].tint) : 'bg-inner'}`}
    >
      {last.sentiment ? <Face sentiment={last.sentiment} /> : null}
      <p className="min-w-0 flex-1 text-sm leading-normal wrap-anywhere text-ink">
        {gist || `${longDay(last.date)}, with nothing written down.`}
      </p>
    </div>
  );
}

/** Reminders to bring up. The button finishes one where it stands. */
export function Reminders({
  catchupId = null,
  ensureId,
  max,
}: {
  /** The catchup being written, null before its first save. */
  catchupId?: string | null;
  /** Given while one is being written, so a reminder can be left for the next. */
  ensureId?: () => Promise<string | null>;
  max?: number;
}) {
  const { person, change, today } = usePersonPage();
  const can = useCan();
  const rows = bringUp(person.reminders, catchupId);
  const leave = async ({ id, ...kept }: Reminder, ensure: () => Promise<string | null>) => {
    const after = await ensure();
    if (!after) return;
    track('Reminder', 'Changed', 'MovedOn');
    await change('PUT', `reminders/${id}`, { ...kept, after });
  };
  return (
    <ul className="flex flex-col gap-3">
      {rows.slice(0, max).map((reminder) => (
        <li key={reminder.id} className="flex items-start gap-[11px]">
          <IconBox tint="okay">
            <Icon.Reminder />
          </IconBox>
          <p className="min-w-0 flex-1 pt-1 text-sm leading-snug font-medium wrap-anywhere text-ink">
            {reminder.text}
          </p>
          {can('edit') ? (
            <span className="flex shrink-0">
              {ensureId ? (
                <button
                  type="button"
                  className="relative h-7 cursor-pointer rounded-md px-1.5 text-[13px] font-medium text-muted touch-target hover:text-ink"
                  aria-label={`Leave for next time: ${reminder.text}`}
                  onClick={() => void leave(reminder, ensureId)}
                >
                  Next Time
                </button>
              ) : null}
              <Tooltip label="Done">
                <button
                  type="button"
                  className="relative flex size-7 cursor-pointer items-center justify-center rounded-md text-muted touch-target hover:bg-inner hover:text-ink"
                  aria-label={`Done: ${reminder.text}`}
                  onClick={() => {
                    track('Reminder', 'Changed', 'Ticked');
                    const { id: _, ...kept } = reminder;
                    void change('PUT', `reminders/${reminder.id}`, { ...kept, doneOn: today });
                  }}
                >
                  <Icon.Check />
                </button>
              </Tooltip>
            </span>
          ) : null}
        </li>
      ))}
    </ul>
  );
}

/** The day of the next catchup and what to bring to it. */
export function NextCatchup({ stacked }: { stacked: boolean }) {
  const { person, today, open } = usePersonPage();
  const can = useCan();
  const next = nextCatchup(person, today);
  const draft = drafts(person)[0];
  if (!next && !draft) return null;
  const waiting = bringUp(person.reminders, null);
  const still = openActions(person);
  const last = finished(person)[0];
  const anything = waiting.length > 0 || still.length > 0 || !!last;
  const day = draft?.record.date ?? next?.date ?? today;
  const start = can('edit') ? (
    <div
      className={`flex gap-2.5 ${stacked ? 'flex-wrap *:flex-1 max-[359px]:*:!px-3 max-[359px]:[&_svg]:hidden' : ''}`}
    >
      {draft ? null : (
        <Press look="plain" onClick={() => open({ kind: 'details', plan: true })}>
          <Icon.Meeting size={17} />
          {next?.planned ? 'Reschedule' : 'Schedule'}
        </Press>
      )}
      <Press look="own" onClick={() => open({ kind: 'catchup', id: draft?.id ?? null })}>
        <Icon.Play />
        {draft ? 'Continue Catchup' : 'Start Catchup'}
      </Press>
    </div>
  ) : null;
  return (
    <Card aria-label="Next catchup" className="flex flex-col gap-[18px] !border-own-edge">
      <div className="flex items-center gap-4">
        <div
          aria-hidden
          className="w-[58px] shrink-0 rounded-[14px] bg-own-tint pt-2 pb-[9px] text-center text-own-ink"
        >
          <div className="text-xs leading-tight font-semibold">{shortMonth(day)}</div>
          <div className="text-2xl leading-[1.1] font-bold tracking-tight">
            {Number(day.slice(8))}
          </div>
        </div>
        <div className="min-w-0 flex-1">
          <h2 className="text-xl leading-tight font-bold tracking-tight text-balance text-ink max-sm:text-lg">
            {draft ? 'Catchup in Progress' : nextTitle(next!, today)}
          </h2>
          <p className="mt-0.5 text-sm text-body">
            {draft
              ? 'Saved as a draft. It counts once you finish it.'
              : anything
                ? 'Here is what to bring.'
                : 'Nothing to bring yet.'}
          </p>
        </div>
        {stacked ? null : start}
      </div>
      {anything ? (
        <div
          className={`grid gap-6 border-t border-edge pt-[18px] ${stacked ? '' : 'auto-cols-fr grid-flow-col'}`}
        >
          {waiting.length > 0 ? (
            <Part title="Reminders">
              <Reminders max={SHOWN} />
            </Part>
          ) : null}
          {still.length > 0 ? (
            <Part title="Still Open">
              <ActionRows rows={still.slice(0, 2)} from={false} />
            </Part>
          ) : null}
          {last ? (
            <Part title="Last Time">
              <LastTime />
            </Part>
          ) : null}
        </div>
      ) : null}
      <PrepareWithAi />
      {stacked ? start : null}
    </Card>
  );
}
