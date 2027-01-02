'use client';

// An action of its own, added from the Actions tab (livemanage/docs/specs/006-person/records.md), and the fields any one action has.
import type { Action, SoloAction } from '@livemanage/people';
import { DateInput } from '@liveworkspace/ui';
import { checklistHeroArt } from '@liveworkspace/ui/dialog-hero-art/checklist';
import { useState } from 'react';
import { track } from '@/lib/telemetry';
import { WhoField } from './ActionsField';
import { WhereTheyGo } from './ActionsTo';
import { GlyphButton, LINE_FIELD, Quiet } from './bits';
import { firstName, usePersonPage } from './context';
import { useProblems } from './field-errors';
import { Field, FormDialog } from './Form';
import * as Icon from './icons';
import { useOpenedOn } from './SaveNote';
import { useDeleteRecord } from './useDeleteRecord';

export const NO_ACTION = 'Say what will be done.';

export function ActionFields({
  action,
  wrong,
  onChange,
  about = '',
}: {
  action: Action;
  /** What is wrong with its words. */
  wrong: string | undefined;
  onChange: (action: Action) => void;
  /** More on what it is, under its words. */
  about?: string;
}) {
  return (
    <>
      <Field label="What Will Be Done" wrong={wrong}>
        {(id, told) => (
          <input
            id={id}
            {...told}
            value={action.text}
            maxLength={500}
            onChange={(e) => onChange({ ...action, text: e.target.value })}
            className={LINE_FIELD}
          />
        )}
      </Field>
      {about ? <Quiet className="-mt-2">{about}</Quiet> : null}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Due">
          {(id) => (
            <DateInput
              id={id}
              unstyled
              clearable={false}
              value={action.due ?? undefined}
              onCommit={(due) => onChange({ ...action, due: due ?? null })}
              className={LINE_FIELD}
            />
          )}
        </Field>
        <Field label="Who It Is For">
          {(id) => <WhoField id={id} action={action} onChange={onChange} />}
        </Field>
      </div>
      {action.sentTo ? (
        <Quiet>It is already a card on a board. A change here doesn’t change the card.</Quiet>
      ) : null}
    </>
  );
}

export function ActionDialog({ id, onClose }: { id: string | null; onClose: () => void }) {
  const { person, today, change } = usePersonPage();
  const remove = useDeleteRecord();
  const row = person.records.find((r) => r.id === id);
  const held = row?.record.kind === 'action' ? row.record : null;
  const [action, setAction] = useState<Action>(
    () =>
      held?.actions[0] ?? {
        id: crypto.randomUUID(),
        text: '',
        due: null,
        doneOn: null,
        assignee: null,
      },
  );
  const [busy, setBusy] = useState(false);
  const { version, newer, conflict } = useOpenedOn(row, busy, (theirs) => {
    if (theirs.kind === 'action') setAction(theirs.actions[0]);
  });
  const problems = useProblems({ text: !action.text.trim() && NO_ACTION });
  if (id && !held) return null;
  const save = async () => {
    setBusy(true);
    const record: SoloAction = {
      kind: 'action',
      date: held?.date ?? today,
      actions: [{ ...action, text: action.text.trim() }],
    };
    const saved = id
      ? await change('PUT', `records/${id}`, { version, record })
      : await change('POST', 'records', { record });
    setBusy(false);
    if (!saved) return;
    if (!id) track('Record', 'Created', 'Action');
    onClose();
  };
  return (
    <FormDialog
      title={id ? 'Edit Action' : 'Add Action'}
      art={checklistHeroArt}
      help="actionList"
      size="lg"
      subtitle={`Something agreed with ${firstName(person.name)}, outside a catchup or a meeting.`}
      aside={
        row ? (
          <GlyphButton
            label="Delete Action"
            onClick={() => {
              onClose();
              remove(row);
            }}
          >
            <Icon.Trash />
          </GlyphButton>
        ) : null
      }
      save={id ? 'Save' : 'Add Action'}
      disabled={busy || newer}
      problems={problems}
      onSave={() => void save()}
      onClose={onClose}
    >
      {conflict}
      <ActionFields action={action} wrong={problems.of('text')} onChange={setAction} />
      {id ? null : <WhereTheyGo />}
    </FormDialog>
  );
}
