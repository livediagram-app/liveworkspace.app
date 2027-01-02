'use client';

// Where a person's actions go: the Inbox of whoever each is for, or a board they become cards on.
import type { ActionsBoard, ActionsTo as Where } from '@livemanage/people';
import { newAttempt } from '@liveworkspace/index-client';
import { SendPlanList } from '@liveworkspace/workbench/components/send-to-plan/SendPlanList';
import {
  usePlanList,
  usePlanTarget,
} from '@liveworkspace/workbench/components/send-to-plan/usePlanPick';
import { indexClient } from '@liveworkspace/workbench/lib/index-client';
import { useId, useState } from 'react';
import { LINE_FIELD, Press, Quiet } from './bits';
import { firstName, usePersonPage } from './context';
import { FieldError, told, WRONG_BOX } from './field-errors';
import { Choice, Field, Part, Wrong } from './Form';
import * as Icon from './icons';

const WHERE = [
  { value: 'inbox', label: 'My Inbox' },
  { value: 'board', label: 'A Plan Board' },
  { value: 'file', label: 'Stay in This File' },
] as const;

export function ActionsTo({
  value,
  board,
  wrong,
  onBoard,
  onChange,
}: {
  /** Null for the Inbox, and while no plan is picked yet. */
  value: Where | null;
  /** A board is asked for, whether or not one is picked. */
  board: boolean;
  /** Said while a board is asked for and none is picked. */
  wrong: string | undefined;
  onBoard: (board: boolean) => void;
  onChange: (value: Where | null) => void;
}) {
  const { offline } = usePersonPage();
  return (
    <Part icon={<Icon.Actions />} tint="own" title="Where Should Actions Go?">
      {offline ? (
        <Quiet>
          They stay in this browser, and one for you shows in your Inbox here once you sign in. Sync
          this person to send them to anyone else, or to a board.
        </Quiet>
      ) : (
        <>
          <Choice
            label="Where actions go"
            options={WHERE}
            value={board ? 'board' : value === 'file' ? 'file' : 'inbox'}
            onChange={(where) => {
              onBoard(where === 'board');
              if (where !== 'board') onChange(where === 'file' ? 'file' : null);
              else if (value === 'file') onChange(null);
            }}
          />
          {board ? (
            <Board value={value === 'file' ? null : value} wrong={wrong} onChange={onChange} />
          ) : value === 'file' ? (
            <Quiet>
              Only in this file, for anyone who can open it. They go to nobody’s Inbox and no board.
            </Quiet>
          ) : (
            <Quiet>
              Each goes to the Inbox of whoever it is assigned to. One for the person themselves
              stays on this page.
            </Quiet>
          )}
        </>
      )}
    </Part>
  );
}

/** Where this person's go, in words, with the way to change it. */
export function WhereTheyGo({ onChange }: { onChange?: () => void }) {
  const { person, offline } = usePersonPage();
  const { actionsTo } = person.details;
  const words = offline
    ? 'Actions stay in this browser.'
    : actionsTo === 'file'
      ? 'Actions stay in this file.'
      : actionsTo
        ? 'Actions become cards on a plan board.'
        : 'Actions go to the Inbox of whoever each is for.';
  return (
    <div className="flex flex-wrap items-center gap-x-3">
      <Quiet>{words}</Quiet>
      {onChange ? (
        <Press look="text" onClick={onChange}>
          Change
        </Press>
      ) : null}
    </div>
  );
}

function Board({
  value,
  wrong,
  onChange,
}: {
  value: ActionsBoard | null;
  wrong: string | undefined;
  onChange: (value: ActionsBoard) => void;
}) {
  const { person } = usePersonPage();
  const id = useId();
  const [query, setQuery] = useState('');
  const [plan, setPlan] = useState<{ id: string; title: string } | null>(null);
  const [attempt] = useState(newAttempt);
  const [creating, setCreating] = useState(false);
  const [failed, setFailed] = useState(false);
  const { listed, add } = usePlanList(indexClient, query);
  const planId = plan?.id ?? value?.planId ?? null;
  const target = usePlanTarget(indexClient, planId, ({ boards = [] }) => {
    if (!planId) return;
    const kept = value?.planId === planId ? value : null;
    const at = boards.find((b) => b.id === kept?.board) ?? boards[0];
    const column = at?.columns.find((c) => c === kept?.column) ?? at?.columns[0];
    if (at && column) onChange({ planId, board: at.id, column });
  });
  const boards = target.state === 'ready' ? target.boards : [];
  const here = boards.find((b) => b.id === value?.board);
  const make = async (name: string) => {
    setCreating(true);
    setFailed(false);
    try {
      const { item } = await indexClient.newPlanForSend(name, attempt.id());
      attempt.done();
      add(item);
      setPlan(item);
      setQuery('');
    } catch {
      setFailed(true);
    } finally {
      setCreating(false);
    }
  };
  return (
    <>
      <div
        role="group"
        aria-label="Plan"
        data-field=""
        data-wrong={wrong ? '' : undefined}
        aria-describedby={told(id, wrong)['aria-describedby']}
        className={`flex flex-col gap-2.5 ${wrong ? WRONG_BOX : ''}`}
      >
        <SendPlanList
          plans={listed}
          query={query}
          onQuery={setQuery}
          pickedId={planId}
          picked={plan}
          onPick={setPlan}
          newName={`Actions with ${firstName(person.name)}`}
          onCreate={(name) => void make(name)}
          creating={creating}
        />
        <FieldError id={id}>{wrong}</FieldError>
      </div>
      {failed ? <Wrong>That plan didn’t get made. Try again in a moment.</Wrong> : null}
      {target.state === 'refused' ? (
        <Wrong>That plan can’t be opened for editing. Pick another.</Wrong>
      ) : target.state === 'ready' && boards.length === 0 ? (
        <Quiet>That plan has no board. Pick another, or make a new one.</Quiet>
      ) : value && here ? (
        <div className="grid grid-cols-2 gap-2">
          <Field label="Board">
            {(id) => (
              <select
                id={id}
                value={here.id}
                onChange={(e) => {
                  const next = boards.find((b) => b.id === e.target.value);
                  if (next?.columns[0])
                    onChange({ ...value, board: next.id, column: next.columns[0] });
                }}
                className={`${LINE_FIELD} cursor-pointer`}
              >
                {boards.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
            )}
          </Field>
          <Field label="Column">
            {(id) => (
              <select
                id={id}
                value={value.column}
                onChange={(e) => onChange({ ...value, column: e.target.value })}
                className={`${LINE_FIELD} cursor-pointer`}
              >
                {here.columns.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            )}
          </Field>
        </div>
      ) : null}
      <Quiet>
        Every open action becomes a card, and new ones do as they are agreed. Anyone who can open
        the plan can read them. Nothing else in this file goes with them.
      </Quiet>
    </>
  );
}
