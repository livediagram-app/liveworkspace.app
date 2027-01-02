'use client';

// The Actions tab (livemanage/docs/specs/007-editor/screens.md "Actions"): every action grouped by when it is due, for this person or
// for everyone the account can open. Ticking happens in their file.
import type { ActionDTO } from '@livemanage/api-schema';
import { actionsOf, addDays, isOverdue, type Action } from '@livemanage/people';
import { Spinner } from '@liveworkspace/ui';
import { useCallback, useEffect, useState, type ComponentType, type ReactNode } from 'react';
import { useToast } from '@/hooks/ui/useToast';
import { askPerson, listActions, type Refusal } from '@/lib/person/client';
import { plural } from '@/lib/person/dates';
import { dueWords } from '@/lib/person/reading';
import { refusalWords } from '@/lib/person/usePerson';
import { track } from '@/lib/telemetry';
import { ActionRows, useWhose } from './ActionRows';
import { WhereTheyGo } from './ActionsTo';
import { ViewButton, ViewPage } from './Banner';
import { Card, Fold, IconBox, LINE_FIELD, Press, Quiet, Ring, TickBox, type Tint } from './bits';
import { firstName, useCan, usePersonPage } from './context';
import * as Icon from './icons';
import { Sample, useSampled } from './Sample';

const WEEK = 7;
type Group = 'late' | 'soon' | 'later' | 'undated' | 'done';
const GROUPS: readonly {
  id: Group;
  title: string;
  tint: Tint;
  icon: ComponentType<{ size?: number }>;
}[] = [
  { id: 'late', title: 'Overdue', tint: 'bad', icon: Icon.Reminder },
  { id: 'soon', title: 'Next 7 Days', tint: 'own', icon: Icon.Actions },
  { id: 'later', title: 'Later', tint: 'blue', icon: Icon.Year },
  { id: 'undated', title: 'No Date', tint: 'slate', icon: Icon.Actions },
  { id: 'done', title: 'Finished', tint: 'good', icon: Icon.Tick },
];

const groupOf = (action: Action, today: string): Group =>
  action.doneOn !== null
    ? 'done'
    : action.due === null
      ? 'undated'
      : isOverdue(action, today)
        ? 'late'
        : action.due <= addDays(today, WEEK)
          ? 'soon'
          : 'later';

/** How they stand, then each group that has any. */
function Grouped<T extends { action: Action }>({
  rows,
  children,
}: {
  rows: readonly T[];
  children: (rows: readonly T[]) => ReactNode;
}) {
  const { today } = usePersonPage();
  const by = new Map(
    GROUPS.map(({ id }) => [id, rows.filter(({ action }) => groupOf(action, today) === id)]),
  );
  const count = (id: Group) => by.get(id)?.length ?? 0;
  const done = count('done');
  const open = rows.length - done;
  return (
    <>
      <Card className="flex flex-wrap items-center gap-x-5 gap-y-3">
        <Ring done={done} all={rows.length} />
        <div className="min-w-0 flex-1">
          <p className="text-lg leading-snug font-bold tracking-tight text-ink">
            {open ? plural(open, 'Open Action') : 'No Open Actions'}
          </p>
          <p className="text-sm text-body">
            {`${done} of ${rows.length} finished`}
            {count('late') ? (
              <span className="font-semibold text-bad-ink">{`, ${count('late')} overdue`}</span>
            ) : null}
          </p>
        </div>
      </Card>
      {GROUPS.map((group) => {
        const held = by.get(group.id);
        if (!held?.length) return null;
        const listed =
          group.id === 'done'
            ? held.toSorted((a, b) =>
                (b.action.doneOn ?? '').localeCompare(a.action.doneOn ?? '', 'en-US'),
              )
            : held;
        return (
          // What is finished starts closed.
          <Fold
            key={group.id}
            mark={
              <IconBox tint={group.tint} size={34}>
                <group.icon size={16} />
              </IconBox>
            }
            title={group.title}
            line={plural(held.length, 'action')}
            start={group.id !== 'done'}
          >
            {children(listed)}
          </Fold>
        );
      })}
    </>
  );
}

const Theirs = () => {
  const { person } = usePersonPage();
  return <Grouped rows={actionsOf(person.records)}>{(rows) => <ActionRows rows={rows} />}</Grouped>;
};

function OthersRows({
  rows,
  onTick,
}: {
  rows: readonly ActionDTO[];
  onTick: (row: ActionDTO) => void;
}) {
  const { today } = usePersonPage();
  const whose = useWhose();
  return (
    <ul className="flex flex-col gap-3.5">
      {rows.map((row) => {
        const { action } = row;
        const said = dueWords(action.due, row.from, today, action.doneOn);
        return (
          <li key={`${row.recordId} ${action.id}`} className="flex items-start gap-3">
            <TickBox
              done={action.doneOn !== null}
              label={`${action.doneOn ? 'Reopen' : 'Finish'} ${action.text}`}
              onClick={() => onTick(row)}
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
                <span className={said.late ? 'font-semibold text-bad-ink' : ''}>{said.due}</span>
              </p>
            </div>
            <span className="shrink-0 text-[13px] text-muted">
              {action.assignee === null ? row.personName : whose(action.assignee).name}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

type Read = { actions: ActionDTO[]; partial: boolean } | 'failed' | null;

function Others({
  read,
  who,
  reload,
}: {
  read: Read;
  who: string;
  reload: (again?: boolean) => void;
}) {
  const { person, as, act, today } = usePersonPage();
  const toast = useToast();
  if (read === null)
    return (
      <div className="flex h-40 items-center justify-center">
        <Spinner />
      </div>
    );
  if (read === 'failed')
    return (
      <Card className="flex flex-col items-center gap-3 !py-10">
        <Quiet>The list didn’t load.</Quiet>
        <Press look="plain" onClick={() => reload(true)}>
          Try Again
        </Press>
      </Card>
    );
  const tick = async (row: ActionDTO) => {
    const done = row.action.doneOn !== null;
    const path = `records/${row.recordId}/actions/${row.action.id}`;
    const body = { doneOn: done ? null : today };
    // Through the page where it is the person on it, so what is behind this list changes too.
    const answer = await (row.personId === person.id
      ? act('PUT', path, body)
      : askPerson(row.personId, { who: as.who }, 'PUT', path, body).catch((): Refusal => ({
          status: 0,
          body: {},
        })));
    if (!('ok' in answer && answer.ok)) return void toast.error(refusalWords(answer));
    track('Action', 'Changed', done ? 'Reopened' : 'Finished');
    reload();
  };
  return (
    <>
      <Grouped rows={read.actions.filter((a) => who === 'all' || a.personId === who)}>
        {(rows) => <OthersRows rows={rows} onTick={(row) => void tick(row)} />}
      </Grouped>
      {read.partial ? (
        <Quiet>Some people could not be read, so this list isn’t complete.</Quiet>
      ) : null}
    </>
  );
}

export function ActionsView() {
  const { person, as, today, offline, open } = usePersonPage();
  const can = useCan();
  const [who, setWho] = useState(person.id);
  const [read, setRead] = useState<Read>(null);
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
    if (everyone) void load();
  }, [everyone, load]);
  const here = who === person.id;
  const empty = actionsOf(person.records).length === 0;
  const sampled = useSampled(empty);
  const people =
    read && read !== 'failed'
      ? [...new Map(read.actions.map((a) => [a.personId, a.personName]))].filter(
          ([personId]) => personId !== person.id,
        )
      : [];
  return (
    <ViewPage
      title={
        here
          ? `${firstName(person.name)}’s Actions`
          : who === 'all'
            ? 'Everyone’s Actions'
            : `${firstName(people.find(([other]) => other === who)?.[1] ?? '')}’s Actions`
      }
      several={everyone}
      actions={
        <>
          {everyone ? (
            <select
              aria-label="Whose actions"
              value={who}
              onChange={(e) => {
                setWho(e.target.value);
                // Something here may have been ticked since it was read.
                void load();
              }}
              className={`${LINE_FIELD} min-w-0 flex-1 cursor-pointer sm:!w-auto sm:min-w-44 sm:flex-none`}
            >
              <option value={person.id}>{person.name}</option>
              <option value="all">Everyone</option>
              {people.map(([personId, personName]) => (
                <option key={personId} value={personId}>
                  {personName}
                </option>
              ))}
            </select>
          ) : null}
          {here && can('edit') ? (
            <ViewButton
              icon={<Icon.Plus />}
              name="Add Action"
              word="Action"
              onClick={() => open({ kind: 'action', id: null })}
            />
          ) : null}
        </>
      }
    >
      {here ? (
        <div className="-mt-3">
          <WhereTheyGo
            {...(can('edit') ? { onChange: () => open({ kind: 'details', tab: 'actions' }) } : {})}
          />
        </div>
      ) : null}
      {!here ? (
        <Others
          read={read}
          who={who}
          reload={(again) => {
            if (again) setRead(null);
            void load();
          }}
        />
      ) : sampled ? (
        <Sample until="It goes when you add an action, or agree one in a catchup or a meeting.">
          <Theirs />
        </Sample>
      ) : empty ? (
        <Quiet>{`${firstName(person.name)} has no actions.`}</Quiet>
      ) : (
        <Theirs />
      )}
    </ViewPage>
  );
}
