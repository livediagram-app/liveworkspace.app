'use client';

import type { ActionRow } from '@livepeople/people';
import { SentChip } from '@liveworkspace/workbench/components/send-to-plan/SentChip';
import { refPart, useAllSends } from '@liveworkspace/workbench/components/send-to-plan/send-store';
import { dueWords } from '@/lib/person/reading';
import { track } from '@/lib/telemetry';
import { TickBox, Whose } from './bits';
import { recordOver, useCan, usePersonPage } from './context';

/** The name to show for whoever an action is for. Null is the person themselves. */
export function useWhose() {
  const { person, as, members } = usePersonPage();
  return (assignee: string | null) => {
    if (assignee === null) return { name: person.name, theirs: true };
    if (assignee === as.who.id) return { name: as.who.name || 'You', theirs: false };
    const member = members.find((m) => m.userId === assignee);
    return { name: member?.name ?? 'Someone in Your Team', theirs: false };
  };
}

export function ActionRows({
  rows,
  from = true,
}: {
  rows: readonly ActionRow[];
  /** Says the day each was agreed. */
  from?: boolean;
}) {
  const { person, today, change, as, open } = usePersonPage();
  const sends = useAllSends();
  const can = useCan();
  const whose = useWhose();
  return (
    <ul className="flex flex-col gap-3.5">
      {rows.map(({ recordId, from: day, action }) => {
        const said = dueWords(action.due, day, today, action.doneOn);
        const done = action.doneOn !== null;
        const tick = () => {
          track('Action', 'Changed', done ? 'Reopened' : 'Finished');
          void change('PUT', `records/${recordId}/actions/${action.id}`, {
            doneOn: done ? null : today,
          });
        };
        return (
          <li key={`${recordId} ${action.id}`} className="flex items-start gap-3">
            <TickBox
              done={done}
              label={`${done ? 'Reopen' : 'Finish'} ${action.text}`}
              disabled={!can('tick-action', { mine: action.assignee === as.who.id })}
              onClick={tick}
            />
            <div className="min-w-0 flex-1">
              <button
                type="button"
                onClick={() => {
                  const row = person.records.find((r) => r.id === recordId);
                  if (row) open(recordOver(row.id, row.record));
                }}
                className={`block w-full cursor-pointer rounded text-left text-sm leading-snug font-medium wrap-anywhere text-ink hover:underline focus-visible:outline-2 focus-visible:outline-own-ink ${done ? 'line-through opacity-70' : ''}`}
              >
                {action.text}
              </button>
              <p className="mt-0.5 text-[13px] leading-snug text-muted">
                <span className={said.late ? 'font-semibold text-bad-ink' : ''}>{said.due}</span>
                {from ? `, ${said.from}` : null}
              </p>
              <SentChip
                className="mt-1.5"
                sends={sends.filter((s) => refPart(s.ref) === action.id)}
              />
            </div>
            <Whose {...whose(action.assignee)} />
          </li>
        );
      })}
    </ul>
  );
}
