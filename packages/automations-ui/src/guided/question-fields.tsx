'use client';

// The controls a template's questions are answered with (liveworkspace/docs/specs/018-automations/automations.md "A
// gallery that suggests"): each draws over the part of the rule its question is about, from the builder's own fields,
// so what is set here is what the builder shows. An app adds its own kinds beside them (kit.templates.guided.fields).

import {
  AUTOMATION_TEXT_MAX,
  AUTOMATION_WAIT_HOURS_MAX,
  type AutomationClock,
  type AutomationOnDate,
} from '@liveworkspace/automations';
import {
  EDITED_MINUTES_MAX,
  EDITED_MINUTES_MIN,
  NOT_EDITED_DAYS_MAX,
  weekdayName,
  type ItemPart,
} from '@liveworkspace/automations/item';
import { TextArea, TextInput } from '@liveworkspace/ui';
import type { ComponentType } from 'react';
import { DocTarget, KbTarget, PlanTarget, SpaceTarget } from '../cross-app/cross-app-panels';
import { RevertSnapshotPanel } from '../item/panels/snapshot-panels';
import type { ItemUiOutline } from '../item/types';
import { DateTimeFields } from '../step-panels/OnDatePanel';
import { ChipToggles, PanelField, PanelSelect, WholeNumberInput } from '../step-panels/panel-parts';
import { QUARTER_HOURS, TimeZoneNote } from '../step-panels/ScheduledPanel';
import { readerClock } from '../run-words';
import { ValueTextField } from '../ValueInsert';
import type { QuestionFieldProps } from './types';

type Field = ComponentType<QuestionFieldProps>;
type Named = { id: string; name: string };

const peopleOf = (outline: unknown): readonly Named[] =>
  (outline as Partial<ItemUiOutline> | null)?.item?.people ?? [];

function ClockSelect({
  id,
  at,
  onChange,
}: {
  id: string;
  at: AutomationClock;
  onChange: (at: string) => void;
}) {
  return (
    <PanelSelect id={id} value={at} onChange={(e) => onChange(e.target.value)}>
      {QUARTER_HOURS.map((q) => (
        <option key={q} value={q}>
          {readerClock(q)}
        </option>
      ))}
    </PanelSelect>
  );
}

const WEEK = [1, 2, 3, 4, 5, 6, 0];

const textOf = (v: unknown): string => (typeof v === 'string' ? v : '');

/** A day of the week and a time. */
const WhenField: Field = ({ part, onPart, timeZone }) => {
  const days = (part['days'] as number[] | undefined) ?? [];
  return (
    <div className="flex flex-col gap-1.5">
      <div className="grid grid-cols-2 gap-2">
        <PanelField label="Every">
          {(id) => (
            <PanelSelect
              id={id}
              value={String(days[0] ?? 5)}
              onChange={(e) => onPart({ ...part, days: [Number(e.target.value)] })}
            >
              {WEEK.map((d) => (
                <option key={d} value={d}>
                  {weekdayName(d)}
                </option>
              ))}
            </PanelSelect>
          )}
        </PanelField>
        <PanelField label="At">
          {(id) => (
            <ClockSelect
              id={id}
              at={part['at'] as string}
              onChange={(at) => onPart({ ...part, at })}
            />
          )}
        </PanelField>
      </div>
      <TimeZoneNote timeZone={timeZone} />
    </div>
  );
};

const TimeField: Field = ({ question, part, onPart, timeZone }) => (
  <div className="flex flex-col gap-1.5">
    <PanelField label={question.label}>
      {(id) => (
        <ClockSelect id={id} at={part['at'] as string} onChange={(at) => onPart({ ...part, at })} />
      )}
    </PanelField>
    <TimeZoneNote timeZone={timeZone} />
  </div>
);

const DateField: Field = ({ question, part, onPart, timeZone }) => {
  const { on, at } = part as unknown as AutomationOnDate;
  return (
    <div className="flex flex-col gap-1.5">
      <DateTimeFields
        label={question.label}
        value={{ on, at }}
        onChange={(when) => onPart({ ...part, ...when })}
      />
      <TimeZoneNote timeZone={timeZone} />
    </div>
  );
};

// A number of something, in the one field the question fills.
const numberField =
  (o: { min: number; max: number; unit: string; per?: number }): Field =>
  ({ question, part, onPart }) => {
    const [field] = question.sets as [string];
    const per = o.per ?? 1;
    return (
      <PanelField label={question.label}>
        {(id) => (
          <span className="flex items-center gap-2 text-[13px] text-slate-700 dark:text-slate-200">
            <WholeNumberInput
              compact
              id={id}
              aria-describedby={`${id}-unit`}
              min={o.min}
              max={o.max}
              value={Math.max(o.min, Math.round(Number(part[field]) / per))}
              onValue={(n) => onPart({ ...part, [field]: n * per })}
              className="w-24"
            />
            <span id={`${id}-unit`}>{o.unit}</span>
          </span>
        )}
      </PanelField>
    );
  };

/** Who a notice reaches: any of the item's people. */
const PeopleField: Field = ({ question, part, onPart, outline }) => {
  const to = (part['to'] as { person?: string }[] | undefined) ?? [];
  return (
    <ChipToggles
      label={question.label}
      options={peopleOf(outline).map((p) => ({ value: p.id, label: p.name }))}
      value={to.flatMap((r) => (r.person ? [r.person] : []))}
      hint="Pick at least one person. Each sees it in their Inbox, in every app."
      empty="Nobody here to tell yet."
      onChange={(ids) => onPart({ ...part, to: ids.map((person) => ({ person })) })}
    />
  );
};

const OWNER = '*owner';

/** Who one email goes to: the owner, or one of the item's people. */
const MailToField: Field = ({ question, part, onPart, outline }) => {
  const to = part['to'] as { owner?: true; person?: string };
  const people = peopleOf(outline);
  const value = to.owner ? OWNER : (to.person ?? '');
  return (
    <PanelField label={question.label}>
      {(id) => (
        <PanelSelect
          id={id}
          value={value}
          onChange={(e) =>
            onPart({
              ...part,
              to: e.target.value === OWNER ? { owner: true } : { person: e.target.value },
            })
          }
        >
          {value === '' ? <option value="">Pick a person</option> : null}
          <option value={OWNER}>The Owner</option>
          {people.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </PanelSelect>
      )}
    </PanelField>
  );
};

/** Whose yes counts: anyone who was asked, or one person. */
const ApproverField: Field = ({ question, part, onPart, outline }) => {
  const [who] = part['who'] as { person?: string }[];
  return (
    <PanelField label={question.label}>
      {(id) => (
        <PanelSelect
          id={id}
          value={who?.person ?? ''}
          onChange={(e) => onPart({ ...part, who: [{ person: e.target.value }] })}
        >
          <option value="">Everyone Asked</option>
          {peopleOf(outline).map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </PanelSelect>
      )}
    </PanelField>
  );
};

const WordField: Field = ({ question, part, onPart }) => {
  const [field] = question.sets as [string];
  return (
    <PanelField label={question.label}>
      {(id) => (
        <TextInput
          compact
          id={id}
          maxLength={200}
          value={textOf(part[field])}
          onChange={(e) => onPart({ ...part, [field]: e.target.value })}
        />
      )}
    </PanelField>
  );
};

const WordsField: Field = ({ question, part, onPart }) => {
  const [field] = question.sets as [string];
  return (
    <PanelField label={question.label}>
      {(id) => (
        <TextArea
          id={id}
          rows={3}
          maxLength={200}
          value={textOf(part[field])}
          onChange={(e) => onPart({ ...part, [field]: e.target.value })}
        />
      )}
    </PanelField>
  );
};

/** A message with values in it, as the builder writes one. */
const MessageField: Field = ({ question, part, onPart }) => {
  const [field] = question.sets as [string];
  return (
    <ValueTextField
      label={question.label}
      maxLength={AUTOMATION_TEXT_MAX}
      value={textOf(part[field])}
      onChange={(text) => onPart({ ...part, [field]: text })}
    />
  );
};

// A step in another app's target, as its panel in the builder picks it. A question is only ever about its own kind of
// step, which is what makes the widening sound.
const targetField = <Step,>(
  Target: ComponentType<{
    action: Step;
    onChange: (next: Step) => void;
    invalidPath: string | null;
  }>,
): Field =>
  function TargetQuestion({ part, onPart }) {
    return (
      <Target
        action={part as unknown as Step}
        onChange={(next) => onPart(next as unknown as ItemPart)}
        invalidPath={null}
      />
    );
  };

const SnapshotField: Field = ({ part, onPart, outline }) => (
  <RevertSnapshotPanel
    action={part as never}
    onChange={onPart}
    outline={outline as ItemUiOutline}
    invalidPath={null}
    branch={false}
    personless
  />
);

/** Every shared kind of question but a channel's, which the window draws itself (it knows what is connected). */
export const QUESTION_FIELDS: Readonly<Record<string, Field>> = {
  when: WhenField,
  time: TimeField,
  date: DateField,
  days: numberField({ min: 1, max: NOT_EDITED_DAYS_MAX, unit: 'days' }),
  minutes: numberField({ min: EDITED_MINUTES_MIN, max: EDITED_MINUTES_MAX, unit: 'minutes' }),
  wait: numberField({ min: 1, max: AUTOMATION_WAIT_HOURS_MAX / 24, unit: 'days', per: 24 }),
  people: PeopleField,
  mail_to: MailToField,
  approver: ApproverField,
  word: WordField,
  words: WordsField,
  message: MessageField,
  plan: targetField(PlanTarget),
  space: targetField(SpaceTarget),
  knowledgebase: targetField(KbTarget),
  document: targetField(DocTarget),
  snapshot: SnapshotField,
};
