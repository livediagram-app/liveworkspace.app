// Automations: the AI actions' pure parts (docs/specs/026-plan/automations.md "AI actions"; blueprint automations.md
// "Phase 3: AI actions"). Summarise Card, Suggest Card Type and Triage: the step as a rule holds it (read and
// refused), what a run plans for it, the card as the model is sent it (every part cut to its cap), the request (fixed
// instructions in the system message, the card as one JSON object of data in the user message), the reply read from
// whatever shape the binding answers, and the answer constrained to what a rule could write: a type from the plan's
// list, a priority from the four, labels from the plan's own, a summary cut to length as plain text with no link the
// card didn't hold. The api makes the call and the write (apps/api/src/plan-room/automations/automation-ai.ts). Pure.

import { cutText } from '@liveworkspace/model-core/text-cut';
import {
  AI_MAX_TOKENS as SHARED_AI_MAX_TOKENS,
  AI_EMPTY,
  AI_UNREADABLE,
  aiCappedWords,
  aiCeilingWords,
  isObj,
  plainSummary as plainText,
  type AiRequest,
  type Obj,
} from '@liveworkspace/automations';
import { itemLabels, itemStatus, itemTitle, type Item, type ItemPatch } from '../item';
import { ITEM_LABELS_MAX } from '../limits';
import { PRIORITIES, PRIORITY_LABELS, validateFields, type Priority } from '../fields';
import { typeIn } from '../type-catalogue';
import { withTypeChangeFields } from '../card-retype-fields';
import {
  AUTOMATION_AI_LABELS_MAX,
  AUTOMATION_AI_SUMMARY_MAX,
  AUTOMATION_AI_TASKS,
  AUTOMATION_SUMMARY_AS,
  type AutomationAi,
  type AutomationAiTask,
} from './types';
import { AI_QUOTES_AGAIN, AI_SYSTEM, AI_SYSTEM_REPLY, aiLanguageAgain } from './ai-prompts';
import { aiWrongLanguage, languageMiss, type LanguageMiss } from './ai-language';
import { AI_CUT_AT_QUOTE, aiMisquoted, cutAtQuote, quoteMiss } from './ai-quotes';
import { fieldDefOf, fieldName, statusName, typeHasField, type AutomationOutline } from './outline';
import type { PlannedSegment, RunCarry, Walk } from './plan-walk';

// The request's shape, the reply's reading, the link rules and the words every app's AI steps say are
// @liveworkspace/automations' (liveworkspace/docs/specs/018-automations/blueprints/engine.md "AI").
export {
  AI_CREDITS_UNCHECKED,
  AI_CREDITS_USED,
  AI_EMPTY,
  AI_FAILED,
  AI_NOT_ASKED,
  AI_NOT_SET_UP,
  AI_SLOW,
  AI_UNREADABLE,
  STEP_NOT_DONE,
  dropForeignLinks,
  fencedBody,
  keepOwnLink,
  readAiReply,
  type AiRequest,
} from '@liveworkspace/automations';

// What the model is sent of a card, each part's cap (spec "The model and what it is sent").
export const AI_TITLE_MAX = 200;
export const AI_DESCRIPTION_MAX = 2000;
export const AI_CHECKLIST_ROWS = 20;
export const AI_CHECKLIST_TEXT_MAX = 120;
// Summarise Card reads every comment (spec "What each does"): up to 50, each cut to 400 characters, 6,000 in all, the
// newest kept when there are more.
export const AI_COMMENTS_MAX = 50;
export const AI_COMMENT_TEXT_MAX = 400;
export const AI_COMMENTS_TEXT_MAX = 6000;
// The card type's own text and choice fields (never a link, email, phone or person): how many, and each one's cap
// for Suggest Card Type and Triage, which only sort the card.
export const AI_FIELDS_MAX = 5;
export const AI_FIELD_TEXT_MAX = 400;
// Summarise Card reads a field whole up to 4,000 characters (about 1,000 tokens), the fields 8,000 in all, so a long
// answer in Respond reaches the model whole (spec "The model and what it is sent", Work Tracker 2007).
export const AI_SUMMARY_FIELD_TEXT_MAX = 4000;
export const AI_SUMMARY_FIELDS_TEXT_MAX = 8000;
const AI_FIELD_KINDS: ReadonlySet<string> = new Set(['text', 'longtext', 'choice', 'multichoice']);
// The card types and labels it may choose from.
export const AI_LIST_MAX = 50;
// The most the model may answer, in tokens, per task (a summary's 600 characters are about 150).
export const AI_MAX_TOKENS: Readonly<Record<AutomationAiTask, number>> = {
  ...SHARED_AI_MAX_TOKENS,
  card_type: 40,
  triage: 80,
};

// The steps' names, as Add Action lists them.
export const AUTOMATION_AI_NAMES: Readonly<Record<AutomationAiTask, string>> = {
  summarise: 'Summarise Card',
  card_type: 'Suggest Card Type',
  triage: 'Triage',
};

// The reasons a card AI step fails or is skipped, as the Audit Trail says them.
export const AI_CAPPED = aiCappedWords('plan');
// With Pro on, where the owner's AI credits pay, the day's count is only an abuse ceiling: met, no figure.
export const AI_CEILING = aiCeilingWords('plan');
export const AI_TYPE_UNKNOWN = "The AI picked a card type the plan doesn't have";
export const AI_PRIORITY_UNKNOWN = 'The AI picked a priority outside Urgent, High, Medium and Low';

// ---- The step as a rule holds it ----------------------------------------------------------------------------------

const ID_MAX = 80;

// An AI step read from a rule (validate.ts's readStep hands it here): the step, or where it is wrong and why, the
// path after the step's own (`.field`).
export function readAiStep(s: Obj): { step: AutomationAi } | { path: string; message: string } {
  const task = s['task'];
  if (typeof task !== 'string' || !(AUTOMATION_AI_TASKS as readonly string[]).includes(task))
    return { path: '.task', message: 'task must be summarise, card_type or triage' };
  if (task === 'summarise') {
    const field = s['field'];
    const as = s['as'];
    if (as !== undefined && !(AUTOMATION_SUMMARY_AS as readonly unknown[]).includes(as))
      return { path: '.as', message: 'as must be summary or reply' };
    // The team's summary is no option at all, so a rule saved before Write It As reads the same.
    const reply = as === 'reply' ? ({ as: 'reply' } as const) : {};
    if (field === undefined) return { step: { kind: 'ai', task, ...reply } };
    if (typeof field !== 'string' || field.length === 0 || field.length > ID_MAX)
      return { path: '.field', message: 'field must name one' };
    return { step: { kind: 'ai', task, field, ...reply } };
  }
  if (task === 'card_type') {
    if (typeof s['set'] !== 'boolean')
      return { path: '.set', message: 'set must be true or false' };
    return { step: { kind: 'ai', task, set: s['set'] } };
  }
  const priority = s['priority'];
  const labels = s['labels'];
  if (typeof priority !== 'boolean' || typeof labels !== 'boolean')
    return { path: '', message: 'priority and labels must be true or false' };
  if (!priority && !labels)
    return { path: '', message: 'Triage sets the priority, labels or both' };
  return { step: { kind: 'ai', task: 'triage', priority, labels } };
}

// ---- Words ---------------------------------------------------------------------------------------------------------

type FieldNames = Pick<AutomationOutline, 'types'>;
const EMPTY_OUTLINE: AutomationOutline = {
  types: [],
  statuses: [],
  people: [],
  savedFilters: [],
  formTabs: [],
};
const nameOfField = (o: FieldNames, id: string) =>
  fieldName({ ...EMPTY_OUTLINE, types: o.types }, id);

/** The step as its chip reads: "Summarise Card", "Summarise Card into Notes", "Suggest and Set Card Type",
 *  "Triage Priority". `fieldLabel` names a field from the caller's outline. */
export function aiStepChip(step: AutomationAi, fieldLabel: (id: string) => string): string {
  switch (step.task) {
    case 'summarise': {
      const name = step.as === 'reply' ? 'Summarise Card as a Reply' : 'Summarise Card';
      return step.field ? `${name} into ${fieldLabel(step.field)}` : name;
    }
    case 'card_type':
      return step.set ? 'Suggest and Set Card Type' : 'Suggest Card Type';
    case 'triage':
      return step.priority && step.labels
        ? 'Triage'
        : step.priority
          ? 'Triage Priority'
          : 'Triage Labels';
  }
}

// "Bug, Task or Story", or the first three "and 4 more".
function someOf(names: readonly string[], joiner: 'or' | 'and', most = 3): string {
  if (names.length === 0) return 'none';
  const shown = names.slice(0, most);
  const rest = names.length - shown.length;
  if (rest > 0) return `${shown.join(', ')} and ${rest} more`;
  if (shown.length === 1) return shown[0]!;
  return `${shown.slice(0, -1).join(', ')} ${joiner} ${shown.at(-1)!}`;
}

/** Test on a Card's line: what the step would do, asking nothing; `then`, steps follow it, which read its answer
 *  when it writes the card (so they may differ from the test's, planned on the card as it is now). */
export function aiDryLine(
  step: AutomationAi,
  outline: FieldNames,
  labels: readonly string[] = [],
  then = false,
): string {
  const line = aiDryWords(step, outline, labels);
  return then && aiWritesCard(step) ? `${line}. ${AI_THEN_WORDS}` : line;
}

function aiDryWords(step: AutomationAi, outline: FieldNames, labels: readonly string[]): string {
  switch (step.task) {
    case 'summarise': {
      const what = step.as === 'reply' ? 'write a reply to the reporter' : 'summarise the card';
      return step.field
        ? `Would ${what} into ${nameOfField(outline, step.field)}`
        : `Would ${what} ${step.as === 'reply' ? 'in' : 'into'} a comment`;
    }
    case 'card_type': {
      const names = someOf(
        outline.types.map((t) => t.label),
        'or',
      );
      return `Would suggest a card type from ${names} and ${step.set ? 'set it' : 'comment it'}`;
    }
    case 'triage': {
      const parts = [
        ...(step.priority ? ['set priority'] : []),
        ...(step.labels ? [`add labels from ${someOf(labels, 'and')}`] : []),
      ];
      return `Would ${parts.join(' and ')} from the card's text`;
    }
  }
}

// ---- The plan ------------------------------------------------------------------------------------------------------

// An AI step the run will ask, in its place: the step's index, the step, the line the api settles, the run's counts
// at it (`carry`, for planning the rest afresh once it answers), and `after`, the writes of the steps between it and
// the next AI step (or the end), planned ahead from `after.from` (the card as the steps before it left it). The api
// plans the rest again from the card the step left, once it answered or the day's cap skipped it (replan.ts), and
// never writes anything after a step that failed.
export interface PlannedAi {
  step: number;
  ai: AutomationAi;
  line: number;
  carry: RunCarry;
  after?: PlannedSegment & { from: Item };
}

// What planActions does for an AI step: plans its call, with a line saying what it will do until the api settles it.
export function planAi(step: AutomationAi, index: number, w: Walk): void {
  const run = w.plan.run;
  run.ai.push({
    step: index,
    ai: step,
    line: run.lines.length,
    carry: {
      actions: run.actions,
      turns: run.turns,
      made: w.plan.madeBefore + w.plan.created.length,
    },
  });
  w.plan.line(aiStepChip(step, (id) => fieldName(w.ctx.outline, id, w.type)));
}

/** Whether the step writes the card (a field, its type, its priority or labels), so the steps after it read its
 *  answer; a comment changes nothing a step reads. */
export const aiWritesCard = (step: AutomationAi): boolean =>
  step.task === 'triage' || (step.task === 'card_type' ? step.set : step.field !== undefined);

// Test on a Card's word for the steps after a step that writes the card: it can't know the answer.
export const AI_THEN_WORDS = 'The steps after it read the card as the AI leaves it';

// ---- What the model is sent ----------------------------------------------------------------------------------------

export interface AiCardInput {
  title: string;
  // Absent for a reply to the reporter, which never names it (nor the column).
  type?: string;
  column?: string;
  description?: string;
  checklist?: { text: string; done: boolean }[];
  // Oldest first, text only.
  comments?: string[];
  // The type's filled text and choice fields, in the type's order, by their names.
  fields?: { name: string; value: string }[];
}

const cut = (text: string, max: number): string =>
  text.length <= max ? text : `${cutText(text, max - 1).trimEnd()}…`;

// The card as the sorting steps (Suggest Card Type, Triage) are sent it: aiCardRead's, each field cut to
// AI_FIELD_TEXT_MAX.
export const aiCardInput = (
  card: Item,
  outline: AutomationOutline,
  comments: readonly string[] = [],
): AiCardInput => readCard(card, outline, comments, SORTING).input;

/** The card as the model is sent it for `step`, and `cut`: the names of the parts Summarise Card was sent only the
 *  start of (its description and fields, in the card's order), for its Audit Trail line. */
export interface AiCardRead {
  input: AiCardInput;
  cut: string[];
}

export function aiCardRead(
  card: Item,
  outline: AutomationOutline,
  step: AutomationAi,
  comments: readonly string[] = [],
): AiCardRead {
  // The sorting steps' cuts go unsaid: they only sort the card.
  if (step.task !== 'summarise') return { input: aiCardInput(card, outline, comments), cut: [] };
  return readCard(card, outline, comments, step.as === 'reply' ? REPLY : SUMMARY);
}

// How much of a card each step is sent: a field's cap, the fields' together, and whether its type and column are
// (a reply never names them, so it is never told them).
interface ReadCaps {
  field: number;
  fields: number;
  where: boolean;
}
const SORTING: ReadCaps = {
  field: AI_FIELD_TEXT_MAX,
  fields: AI_FIELDS_MAX * AI_FIELD_TEXT_MAX,
  where: true,
};
const SUMMARY: ReadCaps = {
  field: AI_SUMMARY_FIELD_TEXT_MAX,
  fields: AI_SUMMARY_FIELDS_TEXT_MAX,
  where: true,
};
const REPLY: ReadCaps = { ...SUMMARY, where: false };

// The card as the model is sent it: its title, type and column by name, description, checklist and comments (oldest
// first, as the caller gives them: the newest that fit AI_COMMENTS_MAX and AI_COMMENTS_TEXT_MAX), each cut to its cap;
// empty parts left out. No person, id or link.
function readCard(
  card: Item,
  outline: AutomationOutline,
  comments: readonly string[],
  caps: ReadCaps,
): AiCardRead {
  const cutNames: string[] = [];
  const type = typeIn(outline.types, card.type);
  const status = itemStatus(card);
  const description = card.fields['description'];
  const checklist = card.fields['checklist'];
  const rows = Array.isArray(checklist)
    ? checklist
        .filter(
          (r): r is { text: string; done: boolean } =>
            isObj(r) && typeof r['text'] === 'string' && r['text'].trim() !== '',
        )
        .slice(0, AI_CHECKLIST_ROWS)
        .map((r) => ({ text: cut(r.text, AI_CHECKLIST_TEXT_MAX), done: r.done === true }))
    : [];
  const said: string[] = [];
  let size = 0;
  for (let i = comments.length - 1; i >= 0 && said.length < AI_COMMENTS_MAX; i -= 1) {
    const text = comments[i]!.trim();
    if (text === '') continue;
    const one = cut(text, AI_COMMENT_TEXT_MAX);
    if (size + one.length > AI_COMMENTS_TEXT_MAX) break;
    size += one.length;
    said.push(one);
  }
  said.reverse();
  const hasDescription = typeof description === 'string' && description.trim() !== '';
  if (hasDescription && description.length > AI_DESCRIPTION_MAX) cutNames.push('Description');
  const fields: { name: string; value: string }[] = [];
  let room = caps.fields;
  for (const def of type.custom ?? []) {
    if (fields.length >= AI_FIELDS_MAX) break;
    if (!AI_FIELD_KINDS.has(def.kind)) continue;
    const raw = card.fields[def.id];
    const value = (
      Array.isArray(raw)
        ? raw.filter((v): v is string => typeof v === 'string').join(', ')
        : typeof raw === 'string'
          ? raw
          : ''
    ).trim();
    if (value === '') continue;
    const max = Math.min(caps.field, room);
    if (value.length > max) cutNames.push(def.label);
    // No room left: the field is left out, and named as cut.
    if (max <= 1) continue;
    const sent = cut(value, max);
    room -= sent.length;
    fields.push({ name: def.label, value: sent });
  }
  const input: AiCardInput = {
    title: cut(itemTitle(card), AI_TITLE_MAX),
    ...(caps.where ? { type: type.label } : {}),
    ...(caps.where && status ? { column: statusName(outline, status) } : {}),
    ...(hasDescription ? { description: cut(description, AI_DESCRIPTION_MAX) } : {}),
    ...(rows.length ? { checklist: rows } : {}),
    ...(said.length ? { comments: said } : {}),
    ...(fields.length ? { fields } : {}),
  };
  return { input, cut: cutNames };
}

// The labels the plan's cards use, the most used first (ties by name), AI_LIST_MAX at most: Triage's choices.
export function planLabels(items: readonly Item[]): string[] {
  const counts = new Map<string, number>();
  for (const item of items)
    for (const label of itemLabels(item)) counts.set(label, (counts.get(label) ?? 0) + 1);
  return [...counts]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, AI_LIST_MAX)
    .map(([label]) => label);
}

// What the step chooses from: the plan's card types (Suggest Card Type) or labels (Triage).
export interface AiChoices {
  types?: readonly string[];
  labels?: readonly string[];
}

const stringEnum = (values: readonly string[]) =>
  values.length ? { type: 'string', enum: [...values] } : { type: 'string' };

function schemaOf(task: AutomationAiTask, choices: AiChoices): Obj {
  const object = (properties: Obj) => ({
    type: 'object',
    properties,
    required: Object.keys(properties),
    additionalProperties: false,
  });
  switch (task) {
    case 'summarise':
      return object({ summary: { type: 'string', maxLength: AUTOMATION_AI_SUMMARY_MAX } });
    case 'card_type':
      return object({ type: stringEnum(choices.types ?? []) });
    case 'triage':
      return object({
        priority: stringEnum(PRIORITIES),
        labels: {
          type: 'array',
          items: stringEnum(choices.labels ?? []),
          maxItems: AUTOMATION_AI_LABELS_MAX,
        },
      });
  }
}

/** What else shapes an ask: `reply`, Summarise Card written as a reply to the reporter; `again`, the last answer's
 *  wrong language, and `misquoted`, that it quoted words the card doesn't have, each said in the instructions when it
 *  is asked again. */
export interface AiAsk {
  reply?: boolean;
  again?: LanguageMiss;
  misquoted?: boolean;
}

// The request for one step: the task's fixed instructions, then the card and its choices as one JSON object.
export function aiRequest(
  task: AutomationAiTask,
  card: AiCardInput,
  choices: AiChoices = {},
  more: AiAsk = {},
): AiRequest {
  const base = task === 'summarise' && more.reply ? AI_SYSTEM_REPLY : AI_SYSTEM[task];
  const system = [
    base,
    ...(more.again ? [aiLanguageAgain(more.again)] : []),
    ...(more.misquoted ? [AI_QUOTES_AGAIN] : []),
  ].join(' ');
  const lists =
    task === 'card_type'
      ? { types: (choices.types ?? []).slice(0, AI_LIST_MAX) }
      : task === 'triage'
        ? { priorities: [...PRIORITIES], labels: (choices.labels ?? []).slice(0, AI_LIST_MAX) }
        : undefined;
  const data = lists ? { card, choices: lists } : { card };
  return {
    messages: [
      { role: 'system', content: system },
      { role: 'user', content: JSON.stringify(data) },
    ],
    response_format: {
      type: 'json_schema',
      json_schema: { name: `card_${task}`, schema: schemaOf(task, choices), strict: true },
    },
    max_tokens: AI_MAX_TOKENS[task],
    temperature: 0,
  };
}

// ---- The answer, constrained ---------------------------------------------------------------------------------------

// The card's own text, where a summary's links must already be.
const cardText = (input: AiCardInput): string =>
  [
    input.title,
    input.description ?? '',
    ...(input.checklist ?? []).map((r) => r.text),
    ...(input.comments ?? []),
    ...(input.fields ?? []).map((f) => f.value),
  ].join('\n');

/** A summary as plain text, every link the card didn't hold removed, cut at a word to the summary's length. */
export const plainSummary = (text: string, input: AiCardInput): string =>
  plainText(text, cardText(input), AUTOMATION_AI_SUMMARY_MAX);

const key = (s: string) => s.trim().replace(/\s+/g, ' ').toLowerCase();

// What an AI step writes, once its answer is constrained: a comment, or one patch to the card (`already` when it
// changes nothing), with the Audit Trail's line; or why it can't.
export type AiOutcome =
  | { failed: string }
  | { comment: string; line: string }
  | { patch: ItemPatch; line: string; already: boolean };

export interface AiOutcomeContext {
  card: Item;
  outline: AutomationOutline;
  input: AiCardInput;
  // The parts Summarise Card was sent only the start of (aiCardRead's `cut`): its line says so.
  cut?: readonly string[];
  // The plan's labels (Triage's choices).
  labels?: readonly string[];
}

function summarised(
  step: Extract<AutomationAi, { task: 'summarise' }>,
  reply: Obj,
  ctx: AiOutcomeContext,
): AiOutcome {
  if (typeof reply['summary'] !== 'string') return { failed: AI_UNREADABLE };
  const text = plainSummary(reply['summary'], ctx.input);
  if (text === '') return { failed: AI_EMPTY };
  const said = step.as === 'reply' ? 'Wrote a reply to the reporter' : 'Summarised the card';
  const read = ctx.cut?.length
    ? `. The AI read only the start of ${someOf(ctx.cut, 'and', ctx.cut.length)}`
    : '';
  if (!step.field)
    return {
      comment: text,
      line: `${said} ${step.as === 'reply' ? 'in' : 'into'} a comment${read}`,
    };
  const type = typeIn(ctx.outline.types, ctx.card.type);
  const name = fieldName(ctx.outline, step.field, type);
  const def = fieldDefOf(ctx.outline, step.field, type);
  if (!typeHasField(type, step.field)) return { failed: `A ${type.label} card has no ${name}` };
  if (def?.kind !== 'text' && def?.kind !== 'longtext')
    return { failed: `${name} isn't a text field` };
  if (!validateFields({ [step.field]: text }, 'patch').ok)
    return { failed: `${name} can't hold that value` };
  return {
    patch: { set: { [step.field]: text } },
    line: `${said} into ${name}${read}`,
    already: ctx.card.fields[step.field] === text,
  };
}

function typed(
  step: Extract<AutomationAi, { task: 'card_type' }>,
  reply: Obj,
  ctx: AiOutcomeContext,
): AiOutcome {
  if (typeof reply['type'] !== 'string') return { failed: AI_UNREADABLE };
  const picked = key(reply['type']);
  const type = ctx.outline.types.find((t) => key(t.label) === picked);
  if (!type) return { failed: AI_TYPE_UNKNOWN };
  if (!step.set)
    return {
      comment: `Suggested card type: ${type.label}`,
      line: `Suggested card type ${type.label} in a comment`,
    };
  // Its custom fields map into the new type's with it (item-types.md "Changing a card's type").
  return {
    patch: withTypeChangeFields(ctx.card, { type: type.id }, ctx.outline.types),
    line: `Set the card type to ${type.label}`,
    already: ctx.card.type === type.id,
  };
}

function triaged(
  step: Extract<AutomationAi, { task: 'triage' }>,
  reply: Obj,
  ctx: AiOutcomeContext,
): AiOutcome {
  const type = typeIn(ctx.outline.types, ctx.card.type);
  const set: Record<string, string | string[]> = {};
  const words: string[] = [];
  let already = true;
  if (step.priority) {
    if (!typeHasField(type, 'priority')) return { failed: `A ${type.label} card has no Priority` };
    const p = typeof reply['priority'] === 'string' ? key(reply['priority']) : '';
    if (!(PRIORITIES as readonly string[]).includes(p)) return { failed: AI_PRIORITY_UNKNOWN };
    set['priority'] = p;
    already &&= ctx.card.fields['priority'] === p;
    words.push(`Set priority ${PRIORITY_LABELS[p as Priority]}`);
  }
  if (step.labels) {
    if (!typeHasField(type, 'labels')) return { failed: `A ${type.label} card has no Labels` };
    const known = new Map((ctx.labels ?? []).map((l) => [key(l), l]));
    const has = itemLabels(ctx.card);
    const room = Math.max(0, ITEM_LABELS_MAX - has.length);
    const asked = Array.isArray(reply['labels']) ? (reply['labels'] as unknown[]) : [];
    const added: string[] = [];
    for (const raw of asked) {
      const label = typeof raw === 'string' ? known.get(key(raw)) : undefined;
      if (!label || has.includes(label) || added.includes(label)) continue;
      if (added.length >= Math.min(AUTOMATION_AI_LABELS_MAX, room)) break;
      added.push(label);
    }
    if (added.length) {
      set['labels'] = [...has, ...added];
      already = false;
    }
    words.push(added.length ? `added labels ${added.join(', ')}` : 'no labels fitted');
  }
  const line = words.join(', ');
  return {
    patch: Object.keys(set).length ? { set } : {},
    line: line.charAt(0).toUpperCase() + line.slice(1),
    already,
  };
}

/** The step's answer, constrained to what a rule could write: the comment or patch it makes, or why it can't. */
export function aiOutcome(step: AutomationAi, reply: Obj, ctx: AiOutcomeContext): AiOutcome {
  switch (step.task) {
    case 'summarise':
      return summarised(step, reply, ctx);
    case 'card_type':
      return typed(step, reply, ctx);
    case 'triage':
      return triaged(step, reply, ctx);
  }
}

// ---- The answer's language -----------------------------------------------------------------------------------------

// The card's own text, as its language is told: its title, description and fields (never its checklist or comments).
const ownText = (input: AiCardInput): string =>
  [input.title, input.description ?? '', ...(input.fields ?? []).map((f) => f.value)].join('\n');

/** A Summarise Card answer in a language the card doesn't use (spec "The language is checked"), or null: the other
 *  steps, a reply with no summary (aiOutcome refuses it), an unsure card or answer, the card's language or English. */
export function aiLanguageMiss(
  step: AutomationAi,
  reply: Obj,
  input: AiCardInput,
): LanguageMiss | null {
  const summary = reply['summary'];
  if (step.task !== 'summarise' || typeof summary !== 'string') return null;
  return languageMiss(summary, ownText(input));
}

// ---- The answer's quotes -------------------------------------------------------------------------------------------

// All the text the model was sent, the fields' names with their values, as a quote is looked for in it.
const sentText = (input: AiCardInput): string =>
  [
    input.title,
    input.type ?? '',
    input.column ?? '',
    input.description ?? '',
    ...(input.checklist ?? []).map((c) => c.text),
    ...(input.comments ?? []),
    ...(input.fields ?? []).flatMap((f) => [f.name, f.value]),
  ].join('\n');

/** The first words a Summarise Card answer quotes that the card it was sent doesn't have word for word (spec "Quoted
 *  words are checked"), or null: the other steps, a reply with no summary (aiOutcome refuses it), every quote there. */
export function aiQuoteMiss(step: AutomationAi, reply: Obj, input: AiCardInput): string | null {
  const summary = reply['summary'];
  if (step.task !== 'summarise' || typeof summary !== 'string') return null;
  return quoteMiss(summary, sentText(input));
}

/** Whether a Summarise Card answer stopped where a quotation mark opened (spec "Quoted words are checked"). */
export function aiCutAtQuote(step: AutomationAi, reply: Obj): boolean {
  const summary = reply['summary'];
  return step.task === 'summarise' && typeof summary === 'string' && cutAtQuote(summary);
}

/** What a Summarise Card answer missed: its language, a quote, or an answer cut at a quotation mark. */
export interface AnswerMiss {
  language?: LanguageMiss;
  quote?: string;
  cut?: true;
}

/** The checks on an answer (its language, its quotes, its end), or null when it passes them all. */
export function aiAnswerMiss(
  step: AutomationAi,
  reply: Obj,
  input: AiCardInput,
): AnswerMiss | null {
  const language = aiLanguageMiss(step, reply, input);
  const quote = aiQuoteMiss(step, reply, input);
  const cut = aiCutAtQuote(step, reply);
  if (!language && quote === null && !cut) return null;
  return {
    ...(language ? { language } : {}),
    ...(quote !== null ? { quote } : {}),
    ...(cut ? { cut } : {}),
  };
}

/** The step's failure after a second miss: the language's reason first, then a misquote, then a cut answer. */
export const aiAnswerFailed = (miss: AnswerMiss): string =>
  miss.language
    ? aiWrongLanguage(miss.language)
    : miss.quote !== undefined
      ? aiMisquoted(miss.quote)
      : AI_CUT_AT_QUOTE;
