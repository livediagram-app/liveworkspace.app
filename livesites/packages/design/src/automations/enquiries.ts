// A Contact form's answer, as rules hear it (docs/specs/013-workspace/automations.md "Triggers of its own",
// docs/specs/040-publishing/enquiries.md): Contact Form Answered, the step that makes it a card, what a rule may ask of
// it and the values its words are read by. The trigger carries the kept answer's id and nothing a visitor wrote; the
// room reads the rest from the row as a step runs (apps/api/src/enquiries). Pure.

import { id, not, refuse, text } from '@liveworkspace/automations';
import {
  defineAction,
  defineCondition,
  defineTrigger,
  type ActionKind,
  type ConditionKind,
  type ItemEvent,
  type ItemOwnRef,
  type ItemPart,
  type TriggerKind,
  type ValueKind,
} from '@liveworkspace/automations/item';

const GROUP = 'Website';

export const CONTACT_ANSWERED = 'contact_answered';
export const ANSWER_CARD = 'answer_card';
export const ANSWER = 'answer';
export const NOT_REPLIED = 'not_replied';

// What the trigger's event carries.
export const ENQUIRY_ID = 'enquiry';
export const ENQUIRY_FORM = 'form';

export const ANSWER_ALL = 'answer.all';
export const ANSWER_EMAIL = 'answer.email';
/** `answer.<field id>`: one field's answer. */
export const ANSWER_FIELD = 'answer.';
/** Whether someone has marked it as replied; asked of the room, never written in a text. */
export const REPLIED = '#replied';

/** `form`: the one form it hears, by its section's id, and its name as picked; absent, any form on the site. */
export type ContactAnswered = { kind: 'contact_answered'; form?: string; name?: string };
/** One card in a plan, each answer in the card type's field of the same label. */
export type AnswerCard = {
  kind: 'answer_card';
  planId: string;
  planName?: string;
  cardTypeId: string;
  status: string;
};
export type AnswerOp = 'contains' | 'is' | 'empty';
/** `field`: a field's id, or `all` for any of them. `label`: as it was picked. */
export type AnswerCondition = {
  kind: 'answer';
  field: string;
  label?: string;
  op: AnswerOp;
  text?: string;
  not?: true;
};

const NAME_MAX = 200;
const STATUS_MAX = 100;
const WORDS_MAX = 200;
const named = (key: string, value: unknown): Record<string, string> => {
  const name = typeof value === 'string' ? value.trim().slice(0, NAME_MAX) : '';
  return name ? { [key]: name } : {};
};
// An id, or nothing picked yet: a template's or the form's own before a plan is chosen.
const pick = (value: unknown, path: string): string =>
  value === '' || value === undefined ? '' : id(value, path);

const answered = defineTrigger<ContactAnswered & ItemPart>({
  kind: CONTACT_ANSWERED,
  name: 'Contact Form Answered',
  group: GROUP,
  line: 'a visitor sends a contact form, once the answer is kept in Enquiries',
  format:
    '{"kind":"contact_answered","form"?:section id of a Contact form,"name"?} (no form: any on the site; each step ' +
    'runs even when one before it fails; spam never starts it)',
  hears: [CONTACT_ANSWERED],
  personless: true,
  keepsGoing: true,
  visitor: ANSWER_EMAIL,
  read: (value, path) => ({
    kind: CONTACT_ANSWERED,
    ...(value['form'] === undefined
      ? {}
      : { form: pick(value['form'], `${path}.form`), ...named('name', value['name']) }),
  }),
  defaults: () => ({ kind: CONTACT_ANSWERED }),
  matches: (trigger, event) =>
    trigger.form === undefined || trigger.form === event.data?.[ENQUIRY_FORM],
  words: (trigger) => [
    {
      chip:
        trigger.form === undefined
          ? 'Contact Form Answered'
          : `${trigger.name ? `The Form on ${trigger.name}` : 'A Contact Form'} Answered`,
      trigger: true,
    },
  ],
  said: () => 'Someone answered the contact form',
});

export const ENQUIRY_TRIGGERS: readonly TriggerKind[] = [answered];

const quoted = (name: string | undefined, none: string): string => (name ? `“${name}”` : none);

const answerCard = defineAction<AnswerCard & ItemPart>({
  kind: ANSWER_CARD,
  name: 'Make a Card from the Answer',
  group: GROUP,
  line: 'makes a card in a plan, with every answer in its own field, as you',
  format:
    '{"kind":"answer_card","planId":a plan’s id,"planName"?,"cardTypeId":a card type’s id,"status":a column’s status} ' +
    '(only under contact_answered; each answer goes in the card type’s field of the same label)',
  writes: false,
  read: (value, path, ctx) => {
    if (ctx.trigger.kind !== CONTACT_ANSWERED)
      refuse(`${path}.kind`, `${path}.kind needs the Contact Form Answered trigger`);
    const planId = pick(value['planId'], `${path}.planId`);
    const status = value['status'];
    return {
      kind: ANSWER_CARD,
      planId,
      ...(planId ? named('planName', value['planName']) : {}),
      cardTypeId: planId ? pick(value['cardTypeId'], `${path}.cardTypeId`) : '',
      status:
        planId && status !== '' && status !== undefined
          ? text(status, `${path}.status`, STATUS_MAX).trim()
          : '',
    };
  },
  defaults: () => ({ kind: ANSWER_CARD, planId: '', cardTypeId: '', status: '' }),
  words: (a) => [{ chip: `Make a Card in ${quoted(a.planName, 'a Plan')}` }],
  would: (a) => `Would make a card in ${quoted(a.planName, 'a plan')}, every answer in its field`,
  summary: () => 'Make a Card from the Answer',
});

export const ENQUIRY_ACTIONS: readonly ActionKind[] = [answerCard];

const needsAnswer = (kind: string, path: string, name: string): void => {
  if (kind !== CONTACT_ANSWERED)
    refuse(`${path}.kind`, `${path}.kind: ${name} needs the Contact Form Answered trigger`);
};

const OP_WORDS: Readonly<Record<AnswerOp, readonly [is: string, not: string]>> = {
  contains: ['contains', 'does not contain'],
  is: ['is', 'is not'],
  empty: ['is empty', 'is not empty'],
};
const opWords = (c: Pick<AnswerCondition, 'op' | 'not'>): string => OP_WORDS[c.op][c.not ? 1 : 0];
const fieldWords = (c: Pick<AnswerCondition, 'field' | 'label'>): string =>
  c.field === 'all' ? 'Any Answer' : (c.label ?? 'An Answer');

const answerCondition = defineCondition<AnswerCondition & ItemPart>({
  kind: ANSWER,
  name: 'Answer',
  group: 'Conditions',
  line: 'a field of the answer contains some words, is exactly them, or is empty',
  format:
    `{"kind":"answer","field":a field’s id or "all","label"?,"op":"contains"|"is"|"empty","text"?:1 to ${WORDS_MAX} ` +
    'characters (not with empty),"not"?:true} (any case; only under contact_answered)',
  read: (value, path, ctx) => {
    needsAnswer(ctx.trigger.kind, path, 'Answer');
    const op = value['op'];
    if (op !== 'contains' && op !== 'is' && op !== 'empty')
      refuse(`${path}.op`, `${path}.op must be contains, is or empty`);
    return {
      kind: ANSWER,
      field: id(value['field'], `${path}.field`),
      ...named('label', value['label']),
      op: op as AnswerOp,
      ...(op === 'empty' ? {} : { text: text(value['text'], `${path}.text`, WORDS_MAX).trim() }),
      ...not(value['not'], `${path}.not`),
    };
  },
  defaults: () => ({ kind: ANSWER, field: 'all', op: 'contains', text: '' }),
  words: (c) => [
    { chip: fieldWords(c) },
    { word: opWords(c) },
    ...(c.op === 'empty' ? [] : [{ chip: `“${c.text ?? ''}”` }]),
  ],
  holds: (c, ctx) => {
    const said = ctx.value(c.field === 'all' ? ANSWER_ALL : `${ANSWER_FIELD}${c.field}`).trim();
    const low = said.toLowerCase();
    const want = (c.text ?? '').toLowerCase();
    const has = c.op === 'empty' ? said === '' : c.op === 'is' ? low === want : low.includes(want);
    return {
      ok: has !== (c.not === true),
      // What was asked, never what the visitor wrote.
      text: `${fieldWords(c)} ${opWords(c)}${c.op === 'empty' ? '' : ` “${c.text ?? ''}”`}`,
    };
  },
});

const notReplied = defineCondition({
  kind: NOT_REPLIED,
  name: 'Not Replied',
  group: 'Conditions',
  line: 'nobody has marked the enquiry as replied',
  format: '{"kind":"not_replied"} (asked again after a wait; only under contact_answered)',
  read: (_value, path, ctx) => {
    needsAnswer(ctx.trigger.kind, path, 'Not Replied');
    return { kind: NOT_REPLIED };
  },
  defaults: () => ({ kind: NOT_REPLIED }),
  words: () => [{ word: 'nobody has' }, { chip: 'replied' }],
  holds: (_c, ctx) => {
    const replied = ctx.value(REPLIED) !== '';
    return { ok: !replied, text: replied ? 'Somebody has replied' : 'Nobody has replied' };
  },
});

export const ENQUIRY_CONDITIONS: readonly ConditionKind[] = [answerCondition, notReplied];

const NONE = () => '';
// Each read by the room from the kept answer (apps/api/src/enquiries/enquiry-values.ts).
export const ENQUIRY_VALUES: readonly ValueKind[] = [
  { name: ANSWER_ALL, label: 'Every Answer', under: [CONTACT_ANSWERED], fill: NONE },
  { name: ANSWER_EMAIL, label: 'Visitor’s Email', under: [CONTACT_ANSWERED], fill: NONE },
  { name: ANSWER_FIELD, label: 'An Answer', under: [CONTACT_ANSWERED], family: true, fill: NONE },
];

export const ENQUIRY_REFS: readonly ItemOwnRef[] = [
  {
    field: 'form',
    noun: 'a form',
    title: 'The form',
    gone: 'The form it listens to was deleted',
  },
  { field: 'planId', noun: 'a plan', title: 'The plan', gone: 'The plan can’t be reached' },
];

/** The answer's id an event carries, or null for any other event. */
export const enquiryOf = (event: Pick<ItemEvent, 'data'>): string | null => {
  const held = event.data?.[ENQUIRY_ID];
  return typeof held === 'string' ? held : null;
};
