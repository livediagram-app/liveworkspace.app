'use client';

// A performance entry, a meeting or a comment: one short form, saved when it is done.
import type { RecordDTO } from '@livepeople/api-schema';
import {
  actionsIn,
  type Comment,
  type Meeting,
  type Performance,
  type PersonRecord,
} from '@livepeople/people';
import { DateInput } from '@liveworkspace/ui';
import { Dialog } from '@liveworkspace/workbench/components/dialogs/Dialog';
import { useId, useState } from 'react';
import { track } from '@/lib/telemetry';
import { ActionsField, actionsFrom, writtenActions } from './ActionsField';
import { TidyWithAi } from './AiDraft';
import { Field, FormFoot, FormHead } from './Form';
import { recordHeroArt } from './hero-art';
import { GoodOrBad } from './CatchupDrawer';
import { GlyphButton, LINE_FIELD, NOTE_FIELD, Quiet } from './bits';
import { KINDS } from './Composer';
import { firstName, useCan, usePersonPage } from './context';
import * as Icon from './icons';
import { ThemeField } from './ThemeField';
import { useDeleteRecord } from './useDeleteRecord';
import { WriteWithAi } from './WriteWithAi';

type Short = Performance | Meeting | Comment;
const isShort = (record: PersonRecord): record is Short =>
  record.kind !== 'catchup' && record.kind !== 'journey' && record.kind !== 'action';

const blank = (kind: Short['kind'], date: string): Short => {
  switch (kind) {
    case 'performance':
      return { kind, date, title: '', good: true, text: '', themes: [], catchup: null };
    case 'meeting':
      return { kind, date, title: '', text: '', actions: [] };
    case 'comment':
      return { kind, date, text: '' };
  }
};

const TITLES = { performance: 'What Happened', meeting: 'What It Was About' } as const;
const EXAMPLES = {
  performance: 'Led the checkout migration',
  meeting: 'Peak season planning',
} as const;

export function RecordDialog({
  kind,
  recordId,
  onClose,
}: {
  kind: Short['kind'];
  recordId: string | null;
  onClose: () => void;
}) {
  const { person, as, today, change } = usePersonPage();
  const remove = useDeleteRecord();
  const can = useCan();
  const titleId = useId();
  const row = person.records.find((r) => r.id === recordId);
  const [record, setRecord] = useState<Short>(() =>
    row && isShort(row.record) ? row.record : blank(kind, today),
  );
  // The version it was opened on, so a change someone else made meanwhile is never overwritten unseen.
  const [version, setVersion] = useState(row?.version ?? 0);
  const [busy, setBusy] = useState(false);
  const { word } = KINDS[kind];
  const mayEdit = row
    ? can(kind === 'comment' ? 'edit-comment' : 'edit', { mine: row.mine })
    : can(kind === 'comment' ? 'comment' : 'edit');
  const ready = record.kind === 'comment' ? record.text.trim() : record.title.trim();
  const newer = !!row && row.version > version;
  const set = (next: Partial<Performance>) => setRecord((now) => ({ ...now, ...next }) as Short);
  const save = async () => {
    if (!ready || busy) return;
    setBusy(true);
    const written: PersonRecord =
      record.kind === 'meeting'
        ? { ...record, actions: writtenActions(actionsIn(record)) }
        : record;
    const body = { record: written };
    const saved = row
      ? await change<RecordDTO>('PUT', `records/${row.id}`, { version, ...body })
      : await change<RecordDTO>('POST', 'records', body);
    setBusy(false);
    if (!saved) return;
    if (!row) track('Record', 'Created', word);
    onClose();
  };
  return (
    <Dialog
      open
      onClose={onClose}
      titleId={titleId}
      size={kind === 'meeting' ? 'lg' : 'md'}
      phoneSheet="tall"
    >
      <FormHead
        titleId={titleId}
        title={row ? (mayEdit ? `Edit ${word}` : word) : `New ${word}`}
        art={recordHeroArt}
        help={kind === 'performance' ? 'performance' : 'meetings'}
        onClose={onClose}
      />
      <form
        className="flex min-h-0 flex-1 flex-col"
        onSubmit={(e) => {
          e.preventDefault();
          void save();
        }}
      >
        <fieldset
          disabled={!mayEdit}
          className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-6 max-sm:p-4"
        >
          <legend className="sr-only">{`${word} about ${firstName(person.name)}`}</legend>
          {newer ? (
            <div
              role="alert"
              className="flex items-center gap-3 rounded-xl bg-okay p-3 text-sm text-ink"
            >
              <p className="flex-1">Someone else changed this since you opened it.</p>
              <button
                type="button"
                className="min-h-11 cursor-pointer font-semibold underline"
                onClick={() => {
                  if (isShort(row.record)) setRecord(row.record);
                  setVersion(row.version);
                }}
              >
                Use Theirs
              </button>
              <button
                type="button"
                className="min-h-11 cursor-pointer font-semibold underline"
                onClick={() => setVersion(row.version)}
              >
                Keep Mine
              </button>
            </div>
          ) : null}
          {record.kind === 'performance' ? (
            <GoodOrBad good={record.good} onChange={(good) => set({ good })} />
          ) : null}
          {record.kind === 'comment' ? null : (
            <Field label={TITLES[record.kind]}>
              {(id) => (
                <input
                  id={id}
                  value={record.title}
                  maxLength={200}
                  placeholder={EXAMPLES[record.kind]}
                  onChange={(e) => set({ title: e.target.value })}
                  className={LINE_FIELD}
                />
              )}
            </Field>
          )}
          <Field label="Date">
            {(id) => (
              <DateInput
                id={id}
                unstyled
                clearable={false}
                value={record.date}
                onCommit={(date) => {
                  if (date) set({ date });
                }}
                className={LINE_FIELD}
              />
            )}
          </Field>
          <Field label={record.kind === 'comment' ? 'Comment' : 'Notes'}>
            {(id) => (
              <WriteWithAi
                field={record.kind}
                name={record.kind === 'comment' ? 'Comment' : 'Notes'}
                text={record.text}
                about={
                  record.kind === 'comment' || !record.title.trim()
                    ? []
                    : [
                        `${TITLES[record.kind]}: ${record.title}`,
                        record.kind === 'performance' &&
                          (record.good ? 'Good performance' : 'Bad performance'),
                        record.kind === 'performance' &&
                          record.themes.length > 0 &&
                          `Themes: ${record.themes.join(', ')}`,
                        `Date: ${record.date}`,
                      ]
                }
                onText={(text) => set({ text })}
              >
                <textarea
                  id={id}
                  value={record.text}
                  maxLength={20_000}
                  onChange={(e) => set({ text: e.target.value })}
                  className={`${NOTE_FIELD} pr-12`}
                />
              </WriteWithAi>
            )}
          </Field>
          {record.kind === 'performance' ? (
            <ThemeField themes={record.themes} onChange={(themes) => set({ themes })} />
          ) : null}
          {record.kind === 'meeting' && (mayEdit || actionsIn(record).length > 0) ? (
            <>
              <ActionsField
                actions={actionsIn(record)}
                onChange={(next) =>
                  setRecord((now) => ({ ...now, actions: next(actionsIn(now)) }) as Short)
                }
              />
              <TidyWithAi
                actionsOnly
                notes={record.text}
                onTake={({ actions }) =>
                  setRecord(
                    (now) =>
                      ({
                        ...now,
                        actions: [...actionsIn(now), ...actionsFrom(actions, as.who.id)],
                      }) as Short,
                  )
                }
              />
            </>
          ) : null}
          {row?.addedBy.agent ? <Quiet>{`Added by ${row.addedBy.agent}.`}</Quiet> : null}
        </fieldset>
        <FormFoot
          aside={
            row && mayEdit ? (
              <GlyphButton
                label={`Delete ${word}`}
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
          save={mayEdit ? (row ? 'Save' : `Add ${word}`) : null}
          disabled={!ready || busy || newer}
        />
      </form>
    </Dialog>
  );
}
