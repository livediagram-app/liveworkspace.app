'use client';

// A performance entry, a meeting or a comment: one short form, saved when it is done.
import type { RecordDTO } from '@livemanage/api-schema';
import {
  actionsIn,
  RECORD_LIMITS,
  type Comment,
  type Meeting,
  type Performance,
  type PersonRecord,
} from '@livemanage/people';
import { DateInput } from '@liveworkspace/ui';
import { useState } from 'react';
import { track } from '@/lib/telemetry';
import { ActionsField, actionsFrom, writtenActions } from './ActionsField';
import { TidyWithAi } from './AiDraft';
import { useProblems } from './field-errors';
import { Field, FormDialog } from './Form';
import { recordHeroArt } from './hero-art';
import { GoodOrBad } from './GoodOrBad';
import { GlyphButton, LINE_FIELD, NOTE_FIELD, Quiet } from './bits';
import { firstName, useCan, usePersonPage } from './context';
import * as Icon from './icons';
import { KINDS } from './kinds';
import { useOpenedOn } from './SaveNote';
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
const MISSING = { performance: 'Say what happened.', meeting: 'Say what it was about.' } as const;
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
  const row = person.records.find((r) => r.id === recordId);
  const [record, setRecord] = useState<Short>(() =>
    row && isShort(row.record) ? row.record : blank(kind, today),
  );
  const [busy, setBusy] = useState(false);
  const { version, newer, conflict } = useOpenedOn(row, busy, (theirs) => {
    if (isShort(theirs)) setRecord(theirs);
  });
  const { word } = KINDS[kind];
  const mayEdit = row
    ? can(kind === 'comment' ? 'edit-comment' : 'edit', { mine: row.mine })
    : can(kind === 'comment' ? 'comment' : 'edit');
  const problems = useProblems({
    title: record.kind !== 'comment' && !record.title.trim() && MISSING[record.kind],
    text: record.kind === 'comment' && !record.text.trim() && 'Write your comment.',
  });
  const set = (next: Partial<Performance>) => setRecord((now) => ({ ...now, ...next }) as Short);
  const save = async () => {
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
    <FormDialog
      title={row ? (mayEdit ? `Edit ${word}` : word) : `New ${word}`}
      art={recordHeroArt}
      help={kind === 'performance' ? 'performance' : 'meetings'}
      size={kind === 'meeting' ? 'lg' : 'md'}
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
      save={mayEdit ? (row ? 'Save' : `Add ${word}`) : null}
      disabled={busy || newer}
      problems={problems}
      onSave={() => void save()}
      onClose={onClose}
    >
      <fieldset disabled={!mayEdit} className="contents">
        <legend className="sr-only">{`${word} about ${firstName(person.name)}`}</legend>
        {conflict}
        {record.kind === 'performance' ? (
          <GoodOrBad good={record.good} onChange={(good) => set({ good })} />
        ) : null}
        {record.kind === 'comment' ? null : (
          <Field label={TITLES[record.kind]} wrong={problems.of('title')}>
            {(id, told) => (
              <input
                id={id}
                {...told}
                value={record.title}
                maxLength={RECORD_LIMITS.title}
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
        <Field label={record.kind === 'comment' ? 'Comment' : 'Notes'} wrong={problems.of('text')}>
          {(id, told) => (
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
                {...told}
                value={record.text}
                maxLength={RECORD_LIMITS.text}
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
    </FormDialog>
  );
}
