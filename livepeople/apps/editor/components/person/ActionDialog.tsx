'use client';

// An action of its own, added from the Actions tab (livepeople/docs/specs/006-person/records.md), and the fields any one action has.
import type { Action, SoloAction } from '@livepeople/people';
import { DateInput } from '@liveworkspace/ui';
import { checklistHeroArt } from '@liveworkspace/ui/dialog-hero-art/checklist';
import { Dialog } from '@liveworkspace/workbench/components/dialogs/Dialog';
import { useId, useState } from 'react';
import { track } from '@/lib/telemetry';
import { WhoField } from './ActionsField';
import { WhereTheyGo } from './ActionsTo';
import { GlyphButton, LINE_FIELD, Quiet } from './bits';
import { firstName, usePersonPage } from './context';
import { Field, FormFoot, FormHead } from './Form';
import * as Icon from './icons';
import { useDeleteRecord } from './useDeleteRecord';

export function ActionFields({
  action,
  onChange,
  about = '',
}: {
  action: Action;
  onChange: (action: Action) => void;
  /** More on what it is, under its words. */
  about?: string;
}) {
  return (
    <>
      <Field label="What Will Be Done">
        {(id) => (
          <input
            id={id}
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
  const titleId = useId();
  const remove = useDeleteRecord();
  const row = person.records.find((r) => r.id === id);
  const held = row?.record.kind === 'action' ? row.record : null;
  const [version] = useState(row?.version ?? 0);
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
  if (id && !held) return null;
  const ready = action.text.trim() !== '';
  const save = async () => {
    if (!ready || busy) return;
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
    <Dialog open onClose={onClose} titleId={titleId} size="lg">
      <FormHead
        titleId={titleId}
        title={id ? 'Edit Action' : 'Add Action'}
        art={checklistHeroArt}
        help="actionList"
        subtitle={`Something agreed with ${firstName(person.name)}, outside a catchup or a meeting.`}
        onClose={onClose}
      />
      <form
        className="flex flex-col"
        onSubmit={(e) => {
          e.preventDefault();
          void save();
        }}
      >
        <div className="flex flex-col gap-4 p-6 max-sm:p-4">
          <ActionFields action={action} onChange={setAction} />
          {id ? null : <WhereTheyGo />}
        </div>
        <FormFoot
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
          onClose={onClose}
          save={id ? 'Save' : 'Add Action'}
          disabled={busy || !ready}
        />
      </form>
    </Dialog>
  );
}
