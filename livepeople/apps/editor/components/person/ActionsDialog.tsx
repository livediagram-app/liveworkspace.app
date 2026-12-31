'use client';

// One list of every action, for everyone the account can open, or this person alone. Ticking happens in their file.
import type { ActionDTO } from '@livepeople/api-schema';
import { actionsOf } from '@livepeople/people';
import { Spinner } from '@liveworkspace/ui';
import { Dialog } from '@liveworkspace/workbench/components/dialogs/Dialog';
import { useCallback, useEffect, useId, useState } from 'react';
import { useToast } from '@/hooks/ui/useToast';
import { askPerson, listActions } from '@/lib/person/client';
import { dueWords } from '@/lib/person/reading';
import { refusalWords } from '@/lib/person/usePerson';
import { track } from '@/lib/telemetry';
import { ActionRows, useWhose } from './ActionRows';
import { LINE_FIELD, Press, Quiet, TickBox } from './bits';
import { usePersonPage } from './context';
import { Choice, FormHead } from './Form';
import { checklistHeroArt } from '@liveworkspace/ui/dialog-hero-art/checklist';

type Status = 'open' | 'overdue' | 'done' | 'all';
const STATUSES: readonly { value: Status; label: string }[] = [
  { value: 'open', label: 'Open' },
  { value: 'overdue', label: 'Overdue' },
  { value: 'done', label: 'Done' },
  { value: 'all', label: 'All' },
];

const fits =
  (status: Status, today: string) =>
  ({ action }: Pick<ActionDTO, 'action'>) => {
    if (status === 'all') return true;
    if (status === 'done') return action.doneOn !== null;
    return (
      action.doneOn === null && (status === 'open' || (action.due !== null && action.due < today))
    );
  };

export function ActionsDialog({ onClose }: { onClose: () => void }) {
  const { person, as, today, offline } = usePersonPage();
  const titleId = useId();
  const toast = useToast();
  const whose = useWhose();
  const [status, setStatus] = useState<Status>('open');
  const [who, setWho] = useState(person.id);
  const [read, setRead] = useState<{ actions: ActionDTO[]; partial: boolean } | 'failed' | null>(
    null,
  );
  const { id, name } = as.who;
  const everyone = !offline && id !== '';
  const load = useCallback(
    () =>
      listActions({ id, name }, today)
        .then(setRead)
        .catch(() => setRead('failed')),
    [id, name, today],
  );
  useEffect(() => {
    track('Action', 'Opened', 'List');
    if (everyone) void load();
  }, [everyone, load]);
  const others = read && read !== 'failed' ? read.actions : [];
  const people = [...new Map(others.map((a) => [a.personId, a.personName]))];
  const here = who === person.id;
  const fit = fits(status, today);
  const mine = actionsOf(person.records).filter(fit);
  const listed = others.filter((a) => (who === 'all' || a.personId === who) && fit(a));
  const tick = async (row: ActionDTO) => {
    const done = row.action.doneOn !== null;
    const answer = await askPerson(
      row.personId,
      { who: { id, name } },
      'PUT',
      `records/${row.recordId}/actions/${row.action.id}`,
      { doneOn: done ? null : today },
    );
    if (!answer.ok) return void toast.error(refusalWords(answer));
    track('Action', 'Changed', done ? 'Reopened' : 'Finished');
    void load();
  };
  const none = (
    <Quiet className="py-10 text-center">
      {status === 'overdue'
        ? 'Nothing is overdue.'
        : status === 'done'
          ? 'Nothing finished yet.'
          : 'No actions here.'}
    </Quiet>
  );
  return (
    <Dialog open onClose={onClose} titleId={titleId} size="lg" phoneSheet="tall">
      <FormHead
        titleId={titleId}
        title="Actions"
        art={checklistHeroArt}
        help="actionList"
        subtitle="Agreed in catchups with anyone whose file you can open."
        onClose={onClose}
      />
      <div className="flex flex-wrap gap-3 px-6 pt-5 pb-3 max-sm:px-4">
        {everyone ? (
          <select
            aria-label="Whose actions"
            value={who}
            onChange={(e) => setWho(e.target.value)}
            className={`${LINE_FIELD} !w-auto min-w-44 cursor-pointer`}
          >
            <option value={person.id}>{person.name}</option>
            <option value="all">Everyone</option>
            {people.map(([personId, personName]) =>
              personId === person.id ? null : (
                <option key={personId} value={personId}>
                  {personName}
                </option>
              ),
            )}
          </select>
        ) : null}
        <Choice
          label="Status"
          options={STATUSES}
          value={status}
          onChange={setStatus}
          className="flex-1"
        />
      </div>
      <div className="min-h-64 flex-1 overflow-y-auto px-6 pb-5 max-sm:px-4">
        {here ? (
          mine.length ? (
            <div className="pt-2">
              <ActionRows rows={mine} />
            </div>
          ) : (
            none
          )
        ) : read === null ? (
          <div className="flex h-40 items-center justify-center">
            <Spinner />
          </div>
        ) : read === 'failed' ? (
          <div className="flex flex-col items-center gap-3 py-10">
            <Quiet>The list didn’t load.</Quiet>
            <Press
              look="plain"
              onClick={() => {
                setRead(null);
                void load();
              }}
            >
              Try Again
            </Press>
          </div>
        ) : listed.length === 0 ? (
          none
        ) : (
          <ul className="flex flex-col gap-3.5 pt-2">
            {listed.map((row) => {
              const { action } = row;
              const said = dueWords(action.due, row.from, today, action.doneOn);
              return (
                <li key={`${row.recordId} ${action.id}`} className="flex items-start gap-3">
                  <TickBox
                    done={action.doneOn !== null}
                    label={`${action.doneOn ? 'Reopen' : 'Finish'} ${action.text}`}
                    onClick={() => void tick(row)}
                  />
                  <div className="min-w-0 flex-1">
                    <a
                      href={`/person/${encodeURIComponent(row.personId)}#r=${encodeURIComponent(row.recordId)}`}
                      className={`text-sm leading-snug font-medium wrap-anywhere text-ink hover:underline ${action.doneOn ? 'line-through opacity-70' : ''}`}
                    >
                      {action.text}
                    </a>
                    <p className="mt-0.5 text-[13px] text-muted">
                      <span className="font-medium text-body">{row.personName}</span>,{' '}
                      <span className={said.late ? 'font-semibold text-bad-ink' : ''}>
                        {said.due}
                      </span>
                    </p>
                  </div>
                  <span className="shrink-0 text-[13px] text-muted">
                    {action.assignee === null ? row.personName : whose(action.assignee).name}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
        {read && read !== 'failed' && read.partial && !here ? (
          <Quiet className="pt-4">
            Some people could not be read, so this list isn’t complete.
          </Quiet>
        ) : null}
      </div>
    </Dialog>
  );
}
