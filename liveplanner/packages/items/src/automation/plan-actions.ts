// Automations: a run's steps worked out, without touching anything (docs/specs/026-plan/automations.md "Actions",
// "Runs, limits and loops"; blueprint automations.md "Files", "The run"). `planActions` walks the steps and each If /
// Else in order against the card as the steps before left it, folds every change to the card into ONE patch (set and
// clear, in step order), and gathers the comments, the card to make, the emails and the outgoing messages. A branch
// (For Related Cards) plans its actions on each related card the same way, one patch per card; a card that refuses
// one fails its own steps only. Assign in Turn takes the rule's turn and says how many turns the run used. An action
// that would change nothing is "Already so"; one the card refuses fails the run there, with the lines so far. The api
// applies the plan (automation-writes.ts); Test on a Card shows it. A Create Card hands its card on: the walk moves
// onto the card it makes, so every step after it acts on that card, its changes folded into the one card the write
// makes (spec "Steps build on each other"). Pure.

import {
  crossAppChip,
  fillCrossAppStep,
  isCrossAppKind,
  type CrossAppStep,
} from '@liveworkspace/automations/cross-app';
import {
  isSnapshotKind,
  snapshotStepChip,
  type ItemSnapshotStep,
} from '@liveworkspace/automations/item';
import { cutText } from '@liveworkspace/model-core/text-cut';
import {
  itemAssignee,
  itemLabels,
  itemStatus,
  itemTitle,
  type Item,
  type ItemFields,
  type ItemPerson,
} from '../item';
import { withDefaultStatuses } from '../type-catalogue';
import {
  FIELD_VALUES_MAX,
  ITEM_CHECKLIST_MAX,
  ITEM_CHECKLIST_TEXT_MAX,
  ITEM_DESCRIPTION_MAX,
  ITEM_LABELS_MAX,
  ITEM_TITLE_MAX,
} from '../limits';
import { colourFieldOf } from '../item-colour';
import { isTrashed } from '../board-model';
import { copiedCardFields } from '../card-copy';
import { blockingCycleOf, isBlocksField } from '../blocked-by';
import { crossPlanRuleRefusal, isCrossPlanField } from '../cross-plan-links';
import { cardRefOrKey } from '../card-prefix';
import { linkedCardIds } from '../several-values';
import { validateFields } from '../fields';
import { isEmptyFieldValue, requiredCustomFieldsOf } from '../required-fields';
import { typeAllowsStatus } from '../type-catalogue';
import { entryRefusalText, unmetEntryConditions } from '../field-conditions';
import { typeChangeFields } from '../card-retype-fields';
import { AUTOMATION_SUBJECT_MAX } from './validate';
import {
  AUTOMATION_ACTIONS_MAX,
  AUTOMATION_CREATED_PER_RUN,
  AUTOMATION_PERSON_ID,
  AUTOMATION_TEXT_MAX,
  type AutomationAction,
  type AutomationBranch,
  type AutomationGone,
  type AutomationOutgoing,
  type AutomationStep,
  automationPerson,
} from './types';
import { allHold } from './conditions';
import {
  changeNeverHeard,
  fieldDefOf,
  fieldName,
  personOf,
  planHasField,
  statusName,
  typeHasField,
  typeName,
} from './outline';
import { fieldText, fillValues } from './values';
import { relatedCards } from './related';
import { branchWords, notifyChip, waitWords } from './sentence';
import { addressWords, automationAddress } from '@liveworkspace/automations';
import { Failed, fail, failGone, fieldKind, setValueOf } from './set-value';
import { planAi } from './ai-steps';
import { createFieldValue, isCreateFieldKind } from './create-fields';
import type { ItemTypeDef } from '../item-types';
import {
  walkOf,
  type Plan,
  type PlanActionsContext,
  type PlannedCard,
  type PlannedRun,
  type PlannedSegment,
  type PlannedWrites,
  Run,
  type RunCarry,
  type Walk,
} from './plan-walk';

export type {
  PlanActionsContext,
  PlannedCard,
  PlannedCross,
  PlannedSnapshot,
  PlannedEmail,
  PlannedMention,
  PlannedRelated,
  PlannedRun,
  PlannedSegment,
  PlannedSend,
  PlannedThreads,
  PlannedWrites,
  RunCarry,
} from './plan-walk';

// Whoever triggered the rule, when that is a person a card can name.
const triggerPerson = (ctx: PlanActionsContext): ItemPerson | null =>
  ctx.role === 'automation' || ctx.role === 'system' || ctx.by.id === AUTOMATION_PERSON_ID
    ? null
    : ctx.by;

// Assign in Turn: whose turn it is (passing over people who left the plan), and the turns that took.
function inTurn(ids: readonly string[], w: Walk): ItemPerson {
  const base = (w.ctx.turn ?? 0) + w.plan.run.turns;
  for (let i = 0; i < ids.length; i += 1) {
    const person = personOf(w.ctx.outline, ids[(base + i) % ids.length]!);
    if (!person) continue;
    w.plan.run.turns += i + 1;
    return person;
  }
  return fail('Nobody in turn is in the plan any more');
}

function assign(a: Extract<AutomationAction, { kind: 'assign' }>, w: Walk) {
  const { plan, ctx } = w;
  if ('nobody' in a.to) return plan.line('Unassign', plan.write('assignee', undefined));
  if ('rotate' in a.to) {
    const person = inTurn(a.to.rotate, w);
    return plan.line(`Assign ${person.name} (in turn)`, plan.write('assignee', person));
  }
  const person = 'person' in a.to ? personOf(ctx.outline, a.to.person) : triggerPerson(ctx);
  if (!person)
    return fail(
      'trigger' in a.to ? 'Nobody to assign: no person made the change' : 'That person is gone',
    );
  return plan.line(`Assign ${person.name}`, plan.write('assignee', person));
}

/** A Set Field's line on a card whose type lacks the field: the step skipped, nothing written (spec "Actions"). */
export const setFieldLacked = (type: string, field: string): string =>
  `Skipped: a ${type} card has no ${field}`;

function setField(a: Extract<AutomationAction, { kind: 'set_field' | 'clear_field' }>, w: Walk) {
  const { plan, ctx, type } = w;
  const def = fieldDefOf(ctx.outline, a.field, type);
  const name = fieldName(ctx.outline, a.field, type);
  // A field gone from the plan (the rule needs attention) is never written as hidden data, nor read from.
  if (!planHasField(ctx.outline, a.field)) failGone({ kind: 'field', id: a.field });
  if (a.kind === 'set_field' && 'from' in a.value && !planHasField(ctx.outline, a.value.from))
    failGone({ kind: 'field', id: a.value.from });
  // Another type's field (a mixed plan): never written onto this card where nobody sees it, and no failure either,
  // so a rule for every type never pauses on the types without it. The run goes on.
  if (a.kind === 'set_field' && !typeHasField(type, a.field))
    return plan.line(setFieldLacked(type.label, name));
  if (def?.kind === 'calculated' || def?.calculation) fail(`${name} is worked out, never set`);
  if (isCrossPlanField(def)) fail(crossPlanRuleRefusal(def!.label));
  // Time Spent's entries, a Votes tally and a Comments field change without a write: a rule never writes them.
  if (def && changeNeverHeard(def))
    fail(`${name} is never ${a.kind === 'set_field' ? 'set' : 'cleared'} by a rule`);
  const value =
    a.kind === 'set_field'
      ? setValueOf({
          value: a.value,
          field: a.field,
          name,
          kind: fieldKind(a.field, def),
          options: def?.options,
          card: plan.card,
          outline: ctx.outline,
          now: ctx.now,
          timeZone: ctx.timeZone,
          values: w.values,
        })
      : undefined;
  if (value === undefined) {
    const required = requiredCustomFieldsOf(type).find((f) => f.id === a.field);
    if (required && !isEmptyFieldValue(plan.card.fields[a.field]))
      fail(`${type.label} cards need ${name}`);
    return plan.line(`Clear ${name}`, plan.write(a.field, undefined));
  }
  const checked = validateFields({ [a.field]: value }, 'patch');
  if (!checked.ok) fail(`${name} can't hold that value`);
  return plan.line(`Set ${name} to ${fieldText(value, a.field)}`, plan.write(a.field, value));
}

function apply(a: AutomationAction, w: Walk) {
  const { plan, ctx, type } = w;
  const o = ctx.outline;
  const fill = (text: string) => fillValues(text, { ...w.values, card: plan.card });
  switch (a.kind) {
    case 'move': {
      const name = statusName(o, a.status);
      if (!o.statuses.some((s) => s.status === a.status))
        failGone({ kind: 'column', id: a.status });
      if (!typeAllowsStatus(type, a.status)) fail(`A ${type.label} card can't go in ${name}`);
      // Its Entry Rules (docs/specs/026-plan/card-conditions.md), against the card as the steps before left it; a card
      // already there moves nowhere, so is never refused.
      const unmet =
        itemStatus(plan.card) === a.status
          ? []
          : unmetEntryConditions(type, a.status, plan.card.fields);
      if (unmet.length) fail(entryRefusalText(type, unmet, name));
      return plan.line(`Move to ${name}`, plan.write('status', a.status));
    }
    case 'set_field':
    case 'clear_field':
      return setField(a, w);
    case 'assign':
      return assign(a, w);
    case 'add_label':
    case 'remove_label': {
      const labels = itemLabels(plan.card);
      const has = labels.includes(a.label);
      if (a.kind === 'remove_label')
        return plan.line(
          `Remove Label ${a.label}`,
          plan.write(
            'labels',
            labels.filter((l) => l !== a.label),
          ),
        );
      if (!has && labels.length >= ITEM_LABELS_MAX)
        fail(`A card holds up to ${ITEM_LABELS_MAX} labels`);
      return plan.line(
        `Add Label ${a.label}`,
        plan.write('labels', has ? labels : [...labels, a.label]),
      );
    }
    case 'comment':
      plan.comments.push(cutText(fill(a.text), AUTOMATION_TEXT_MAX));
      return plan.line('Add Comment');
    case 'flag':
      return plan.line('Flag', plan.write('flagged', true));
    case 'unflag':
      return plan.line('Unflag', plan.write('flagged', undefined));
    case 'archive':
      return plan.line('Archive', plan.write('archived', true));
    case 'create_card':
      return createCard(a, w);
    case 'copy_card':
      return copyCard(a, w);
    case 'set_type': {
      const to = o.types.find((t) => t.id === a.type);
      if (!to) return failGone({ kind: 'type', id: a.type });
      const status = itemStatus(plan.card);
      if (status && !typeAllowsStatus(to, status))
        fail(`A ${to.label} card can't be in ${statusName(o, status)}`);
      const changed = plan.retype(to.id);
      // Its custom fields map by name into the new type's, one write with the type (item-types.md "Changing a
      // card's type").
      if (changed)
        for (const [field, value] of Object.entries(
          typeChangeFields(plan.card.fields, type, to, a.map, o.types),
        ))
          plan.write(field, value);
      w.type = to;
      return plan.line(`Change to ${typeName(o, to.id)}`, changed);
    }
    case 'set_colour':
      return plan.line(
        a.colour ? `Set Colour ${a.colour}` : 'Clear Colour',
        plan.write(colourFieldOf(type), a.colour ?? undefined),
      );
    case 'restore':
      return plan.line('Restore From Archive', plan.write('archived', undefined));
    case 'add_checklist':
      return addChecklist(a, w);
    case 'link_card':
      return linkCard(a, w);
    case 'mention': {
      const to =
        'assignee' in a.to
          ? (itemAssignee(plan.card) ?? null)
          : 'trigger' in a.to
            ? triggerPerson(ctx)
            : (personOf(o, a.to.person) ?? null);
      plan.mentions.push({ to, text: cutText(fill(a.text), AUTOMATION_TEXT_MAX) });
      return plan.line(to ? `Mention ${to.name}` : 'Mention (nobody to mention)', to !== null);
    }
    case 'resolve_threads': {
      plan.resolve = true;
      return plan.line('Resolve Threads');
    }
    case 'email': {
      const subject = cutText(fill(a.subject), AUTOMATION_SUBJECT_MAX);
      const body = cutText(fill(a.body), AUTOMATION_TEXT_MAX);
      if ('addresses' in a.to) {
        plan.emails.push({ to: null, addresses: a.to.addresses, subject, body });
        return plan.line(`Send Email to ${addressWords(a.to.addresses)}`);
      }
      if ('field' in a.to) return emailField(a.to.field, subject, body, w);
      const to =
        'assignee' in a.to
          ? (itemAssignee(plan.card) ?? null)
          : 'trigger' in a.to
            ? triggerPerson(ctx)
            : (personOf(o, a.to.person) ?? null);
      plan.emails.push({ to, subject, body });
      return plan.line(
        to ? `Send Email to ${to.name}` : 'Send Email (nobody to send it to)',
        to !== null,
      );
    }
  }
}

/** Send Email to an Email field's address: the line when the card holds none (spec "An Email field of the card"). */
export const notEmailed = (why: string): string => `Not emailed: ${why}`;

// Send Email to the address an Email field of the card holds, as the steps before left it: sent as a typed-in address
// is (the day's limit, Unsubscribe); a type without the field, an empty field or no address sends nothing, the step's
// line saying why, and the run is Skipped. A field gone from the plan fails gone, as a Set Field's does.
function emailField(field: string, subject: string, body: string, w: Walk) {
  const { plan, ctx, type } = w;
  if (!planHasField(ctx.outline, field)) failGone({ kind: 'field', id: field });
  const name = fieldName(ctx.outline, field, type);
  const raw = plan.card.fields[field];
  const why = !typeHasField(type, field)
    ? `a ${type.label} card has no ${name}`
    : typeof raw !== 'string' || raw.trim() === ''
      ? `${name} is empty`
      : null;
  const address = why === null && typeof raw === 'string' ? automationAddress(raw) : null;
  if (address === null) {
    const skipped = notEmailed(why ?? `${name} is not an email address`);
    plan.emails.push({ to: null, skipped, subject, body });
    return plan.failure(skipped);
  }
  plan.emails.push({ to: null, addresses: [address], field: true, subject, body });
  return plan.line(`Send Email to ${address}`);
}

function createCard(a: Extract<AutomationAction, { kind: 'create_card' }>, w: Walk) {
  const { plan, ctx } = w;
  const o = ctx.outline;
  if (plan.madeBefore + plan.created.length >= AUTOMATION_CREATED_PER_RUN)
    fail(`A run makes up to ${AUTOMATION_CREATED_PER_RUN} card`);
  const type = o.types.find((t) => t.id === a.type);
  if (!type) return failGone({ kind: 'type', id: a.type });
  if (a.status && !o.statuses.some((s) => s.status === a.status))
    failGone({ kind: 'column', id: a.status });
  const title = cutText(
    fillValues(a.title, { ...w.values, card: plan.card }).trim(),
    ITEM_TITLE_MAX,
  );
  const fields: ItemFields = { title: title || type.newTitle };
  for (const part of a.copy ?? []) {
    const v = plan.card.fields[part];
    if (!isEmptyFieldValue(v)) fields[part] = v!;
  }
  if (a.linkField) {
    const def = type.custom?.find((f) => f.id === a.linkField && f.kind === 'card');
    if (!def) return noCardField(a.linkField, type.label, w);
    if (isCrossPlanField(def)) fail(crossPlanRuleRefusal(def.label));
    fields[a.linkField] = def.multiple ? [plan.card.id] : plan.card.id;
  }
  const empty = fillCreated(a, fields, type, w);
  const made = ctx.made;
  const planned: PlannedCard = {
    type: type.id,
    ...(a.status ? { status: a.status } : {}),
    fields,
    ...(made ? { id: made.id, key: made.key } : {}),
  };
  plan.created.push(planned);
  const note = empty.length ? ` (left empty: ${empty.join('; ')})` : '';
  plan.line(`Create ${typeName(o, type.id)} "${fields['title'] as string}"${note}`);
  handOver(w, planned);
}

// The walk moved onto the card a Create Card makes: every step after it reads and changes that card (its column the
// step's, else its type's Default State), its lines headed by the card's number in a run with a triggering card, its
// values its own (no longer a cardless run's). The triggering card's plan stays the segment's own (segmentOf).
function handOver(w: Walk, planned: PlannedCard): void {
  const { ctx } = w;
  const [placed] = withDefaultStatuses(
    [{ type: planned.type, ...(planned.status ? { place: { status: planned.status } } : {}) }],
    ctx.outline.types,
  );
  const status = placed?.place?.status;
  const by = automationPerson(ctx.rule.name);
  const card: Item = {
    id: planned.id ?? '',
    type: planned.type,
    key: planned.key ?? 0,
    rank: '',
    fields: { ...planned.fields, ...(status ? { status } : {}) },
    rev: 0,
    createdAt: ctx.now,
    updatedAt: ctx.now,
    createdBy: by,
    updatedBy: by,
  };
  const { cardless, ...rest } = ctx;
  const next: PlanActionsContext = {
    ...rest,
    card,
    url: planned.id && ctx.urlOf ? ctx.urlOf(planned.id) : ctx.url,
  };
  const prefix = cardless
    ? ''
    : planned.key
      ? `${cardRefOrKey(card, ctx.outline.types)} `
      : 'New card ';
  const made = w.plan.madeBefore + w.plan.created.length;
  const from = w.plan;
  Object.assign(w, walkOf(card, from.run, next, prefix), { made: { card: planned, from } });
  w.plan.madeBefore = made;
}

// Create Card's Description and fields (spec "Create Card's Description and fields"), each from its filled-in text:
// written into `fields`, the ones left empty for a reason answered ("Feeling, no such option"). A field gone from the
// plan fails the run, as a Set Field's does.
function fillCreated(
  a: Extract<AutomationAction, { kind: 'create_card' }>,
  fields: ItemFields,
  type: ItemTypeDef,
  w: Walk,
): string[] {
  const fill = (text: string) => fillValues(text, { ...w.values, card: w.plan.card });
  if (a.description !== undefined) {
    const description = cutText(fill(a.description).trim(), ITEM_DESCRIPTION_MAX);
    if (description) fields['description'] = description;
  }
  const empty: string[] = [];
  for (const set of a.fields ?? []) {
    if (!planHasField(w.ctx.outline, set.field)) failGone({ kind: 'field', id: set.field });
    const def = type.custom?.find((f) => f.id === set.field);
    const name = fieldName(w.ctx.outline, set.field, type);
    if (!def || !type.fields.includes(def.id)) {
      empty.push(`${name}, not on a ${type.label} card`);
      continue;
    }
    if (!isCreateFieldKind(def.kind)) {
      empty.push(`${name}, a field a rule never sets`);
      continue;
    }
    const read = createFieldValue(def, fill(set.text));
    if ('value' in read) fields[def.id] = read.value;
    else if (read.empty) empty.push(`${name}, ${read.empty}`);
  }
  return empty;
}

// A Card field the card's type lacks: gone from the plan (its id kept for agents), else named.
const noCardField = (field: string, label: string, w: Walk): never =>
  planHasField(w.ctx.outline, field)
    ? fail(`A ${label} card has no Card field ${fieldName(w.ctx.outline, field)}`)
    : failGone({ kind: 'field', id: field });

// Copy Card: a new card of the card's type, its title and fields (what a copy carries: card-copy.ts), in its column or
// the one chosen.
function copyCard(a: Extract<AutomationAction, { kind: 'copy_card' }>, w: Walk) {
  const { plan, ctx } = w;
  const o = ctx.outline;
  if (plan.madeBefore + plan.created.length >= AUTOMATION_CREATED_PER_RUN)
    fail(`A run makes up to ${AUTOMATION_CREATED_PER_RUN} card`);
  if (a.status && !o.statuses.some((s) => s.status === a.status))
    failGone({ kind: 'column', id: a.status });
  const status = a.status ?? itemStatus(plan.card);
  if (status && !typeAllowsStatus(w.type, status))
    fail(`A ${w.type.label} card can't go in ${statusName(o, status)}`);
  const copied = copiedCardFields(plan.card.fields, w.type);
  const { status: _status, archived: _archived, ...fields } = copied;
  plan.created.push({ type: plan.card.type, ...(status ? { status } : {}), fields });
  plan.line(`Copy Card "${itemTitle(plan.card)}"`);
}

type ChecklistRow = { text: string; done: boolean };

// Add a Checklist: the items the card's checklist lacks (by their text), unticked, after the ones it holds.
function addChecklist(a: Extract<AutomationAction, { kind: 'add_checklist' }>, w: Walk) {
  const { plan, type } = w;
  if (!typeHasField(type, 'checklist')) fail(`A ${type.label} card has no Checklist`);
  const had = Array.isArray(plan.card.fields['checklist'])
    ? (plan.card.fields['checklist'] as ChecklistRow[])
    : [];
  const texts = new Set(had.map((r) => r.text.trim().toLowerCase()));
  const rows = [...had];
  for (const item of a.items) {
    // Cut as a person's item is: a value filled in (a description, a webhook's) may run past it.
    const text = cutText(
      fillValues(item, { ...w.values, card: plan.card }).trim(),
      ITEM_CHECKLIST_TEXT_MAX,
    ).trimEnd();
    if (!text || texts.has(text.toLowerCase())) continue;
    texts.add(text.toLowerCase());
    rows.push({ text, done: false });
  }
  if (rows.length > ITEM_CHECKLIST_MAX) fail(`A checklist holds up to ${ITEM_CHECKLIST_MAX} items`);
  const added = rows.length - had.length;
  const words = added === 1 ? '1 checklist item' : `${added} checklist items`;
  return plan.line(`Add ${words}`, plan.write('checklist', rows));
}

// Link Cards: a Card field pointed at a chosen card, or (a branch's) the card that started the rule. A field of
// several gains it; a single one is replaced. A Blocked By link never closes a loop.
function linkCard(a: Extract<AutomationAction, { kind: 'link_card' }>, w: Walk) {
  const { plan, ctx, type } = w;
  const def = type.custom?.find((f) => f.id === a.field && f.kind === 'card');
  if (!def || !type.fields.includes(def.id)) return noCardField(a.field, type.label, w);
  if (isCrossPlanField(def)) fail(crossPlanRuleRefusal(def.label));
  const chosen = 'card' in a.to ? a.to.card : undefined;
  const to =
    chosen === undefined ? w.values.trigger?.card : ctx.items?.find((i) => i.id === chosen);
  // A card deleted, or in the Trash, is gone (the rule needs attention until it is back).
  if (chosen !== undefined && ctx.items && (!to || isTrashed(to)))
    return fail('The card to link is gone');
  const id = to?.id ?? chosen;
  if (!id) return fail('No card to link');
  if (id === plan.card.id) return fail("A card can't link to itself");
  const has = linkedCardIds(plan.card, def);
  if (def.multiple && !has.includes(id) && has.length >= FIELD_VALUES_MAX)
    fail(`${def.label} holds up to ${FIELD_VALUES_MAX} cards`);
  const next = def.multiple ? (has.includes(id) ? has : [...has, id]) : id;
  const changed = plan.write(def.id, next);
  if (changed && isBlocksField(def) && ctx.items) {
    const before = ctx.items.find((i) => i.id === plan.card.id);
    if (blockingCycleOf(ctx.items, ctx.outline.types, [{ before, next: plan.card }]))
      fail('That link would close a Blocked By loop');
  }
  const title = to ? cardRefOrKey(to, ctx.outline.types) : 'a card';
  return plan.line(`Link ${def.label} to ${title}`, changed);
}

function count(run: Run, n = 1) {
  run.actions += n;
  if (run.actions > AUTOMATION_ACTIONS_MAX)
    fail(`A run makes up to ${AUTOMATION_ACTIONS_MAX} changes`);
}

// An outgoing message: planned with its line, sent (or not, for a test) by the api.
function notify(s: AutomationOutgoing, index: number, w: Walk) {
  const run = w.plan.run;
  run.sends.push({
    step: index,
    via: s.via,
    webhook: s.webhook,
    ...(s.name ? { name: s.name } : {}),
    // An outgoing message: the one text a private repository's pull request title fills (values.ts `outgoing`).
    text: cutText(
      fillValues(s.text, { ...w.values, card: w.plan.card, outgoing: true }),
      AUTOMATION_TEXT_MAX,
    ),
    line: run.lines.length,
  });
  w.plan.line(notifyChip(s));
}

// A step in another app: its texts filled from the card now, sent once the run's card writes land (the runner's), its
// line settled by the index's answer.
function crossStep(s: CrossAppStep, index: number, w: Walk) {
  const run = w.plan.run;
  run.cross.push({
    step: index,
    filled: fillCrossAppStep(s, (t) => fillValues(t, { ...w.values, card: w.plan.card })),
    line: run.lines.length,
  });
  w.plan.line(crossAppChip(s));
}

// Take Snapshot or Revert to Snapshot: planned with its line (Take Snapshot's name filled from the card now), run by
// the api once the run's other writes and steps are done.
function snapshotStep(s: ItemSnapshotStep, w: Walk) {
  const run = w.plan.run;
  run.snapshots.push({
    step: s,
    filled:
      s.kind === 'take_snapshot' ? fillValues(s.name, { ...w.values, card: w.plan.card }) : '',
    line: run.lines.length,
  });
  w.plan.line(snapshotStepChip(s));
}

// A branch: each related card's conditions, then its actions as one patch; a card that refuses one fails alone.
function branch(s: AutomationBranch, top: Walk) {
  const run = top.plan.run;
  count(run, s.then.length);
  const ctx = top.ctx;
  const found = relatedCards(top.plan.card, s.related, ctx.items ?? [], {
    ...ctx,
    card: top.plan.card,
  });
  const at = run.lines.length;
  const shown = found.cards.length;
  const text =
    found.total > shown
      ? `${branchWords(s.related)}: on ${shown} of ${found.total} related cards`
      : `${branchWords(s.related)}: on ${shown} related card${shown === 1 ? '' : 's'}`;
  run.lines.push({ kind: 'branch', ok: true, text, cards: shown });
  const failed: string[] = [];
  for (const card of found.cards) {
    const url = ctx.urlOf?.(card.id) ?? ctx.url;
    const w = walkOf(card, run, { ...ctx, card, url }, `${cardRefOrKey(card, ctx.outline.types)} `);
    w.values = { ...w.values, url, trigger: { card: top.plan.card, url: ctx.url } };
    const held = allHold(s.conditions, { ...ctx, card });
    const miss = held.lines.find((l) => !l.ok);
    if (miss) {
      run.lines.push({
        kind: 'condition',
        ok: false,
        text: `${cardRefOrKey(card, ctx.outline.types)} ${miss.text}`,
      });
      continue;
    }
    let reason: string | undefined;
    let gone: AutomationGone | undefined;
    try {
      for (const a of s.then) apply(a, w);
    } catch (error) {
      if (!(error instanceof Failed)) throw error;
      reason = error.message;
      gone = error.gone;
      w.plan.failure(reason, gone);
      failed.push(cardRefOrKey(card, ctx.outline.types));
    }
    run.related.push({
      card,
      patch: w.plan.patch(),
      comments: w.plan.comments,
      emails: w.plan.emails,
      mentions: w.plan.mentions,
      resolve: w.plan.resolve,
      ...(reason ? { failed: reason } : {}),
      ...(gone ? { gone } : {}),
    });
  }
  if (failed.length)
    run.lines[at] = {
      kind: 'branch',
      ok: false,
      text: `${text}, failed on ${failed.join(', ')}`,
      cards: shown,
    };
}

// The run's steps against the card, worked out: the one patch, the comments, the card to make, the emails, the
// related cards' writes and the messages, with a line per step; or where it failed and why. A Wait ends the plan
// there (`wait`: the rest goes on later, from its next step); `from` starts at a step (the rest after a Wait, or after
// an AI step, with `carry` the run's counts so far), and `through` plans past every Wait (Test on a Card: "Would wait 2
// days, then:"). An AI step cuts the writes there: the steps after it plan a fresh patch from the card as the steps
// before left it, its `after`, which the api plans again once the step answered (spec "How a step runs").
// `prefix`: the run's lines' head, a made card's number when the rest is planned afresh on it after an AI step.
export function planActions(
  steps: readonly AutomationStep[],
  ctx: PlanActionsContext,
  opts: { from?: number; through?: boolean; carry?: RunCarry; prefix?: string } = {},
): PlannedRun {
  const run = new Run(opts.carry);
  let w = walkOf(ctx.card, run, ctx, opts.prefix);
  w.plan.madeBefore = opts.carry?.made ?? 0;
  // The segments cut so far (the first is the run's own fields), the card each later one is planned from, and where
  // the current one's related cards start.
  const cuts: PlannedSegment[] = [];
  const froms: Item[] = [];
  let relatedFrom = 0;
  // The walk after a cut goes on with the card the steps act on (the card a Create Card made, once one did).
  const cut = () => {
    cuts.push(segmentOf(w, relatedFrom));
    froms.push(w.plan.card);
    relatedFrom = run.related.length;
    const made = w.plan.madeBefore + w.plan.created.length;
    w = walkOf(w.plan.card, run, w.ctx, w.plan.prefix);
    w.plan.madeBefore = made;
  };
  const writes = (): PlannedWrites => {
    const all = [...cuts, segmentOf(w, relatedFrom)];
    run.ai.forEach((p, i) => {
      p.after = { ...all[i + 1]!, from: froms[i]! };
    });
    return {
      ...all[0]!,
      sends: run.sends,
      ...(run.cross.length ? { cross: run.cross } : {}),
      ...(run.snapshots.length ? { snapshots: run.snapshots } : {}),
      turns: run.turns,
      ...(run.ai.length ? { ai: run.ai } : {}),
    };
  };
  let wait: { hours: number; from: number } | undefined;
  try {
    for (let index = opts.from ?? 0; index < steps.length; index += 1) {
      const s = steps[index]!;
      if (s.kind === 'wait') {
        if (opts.through) {
          w.plan.line(`Would ${waitWords(s.hours).toLowerCase()}, then:`, true);
          continue;
        }
        w.plan.line(waitWords(s.hours));
        wait = { hours: s.hours, from: index + 1 };
        break;
      }
      if (s.kind === 'for') {
        branch(s, w);
        continue;
      }
      if (s.kind === 'notify') {
        count(run);
        notify(s, index, w);
        continue;
      }
      if (isCrossAppKind(s.kind)) {
        count(run);
        crossStep(s as CrossAppStep, index, w);
        continue;
      }
      if (isSnapshotKind(s.kind)) {
        count(run);
        snapshotStep(s as ItemSnapshotStep, w);
        continue;
      }
      if (s.kind === 'ai') {
        count(run);
        planAi(s, index, w);
        cut();
        continue;
      }
      if (s.kind !== 'if') {
        count(run);
        apply(s as AutomationAction, w);
        continue;
      }
      const held = allHold(s.conditions, { ...w.ctx, card: w.plan.card });
      for (const l of held.lines) run.lines.push({ kind: 'condition', ...l });
      for (const a of held.ok ? s.then : s.else) {
        count(run);
        apply(a, w);
      }
    }
  } catch (error) {
    if (!(error instanceof Failed)) throw error;
    w.plan.failure(error.message, error.gone);
    return {
      failed: error.message,
      ...(error.gone ? { gone: error.gone } : {}),
      lines: run.lines,
      done: writes(),
    };
  }
  return { ...writes(), ...(wait ? { wait } : {}), lines: run.lines };
}

// One segment's writes: its own card's patch and threads, the card it makes, and the related cards its branches
// planned (from `relatedFrom`). A walk handed over to a card it made: the triggering card's plan is the segment's own,
// and the made card is finished from the walk's (what the steps after Create Card left on it).
function segmentOf(w: Walk, relatedFrom: number): PlannedSegment {
  const own: Plan = w.made?.from ?? w.plan;
  const made = w.made;
  return {
    patch: own.patch(),
    comments: own.comments,
    created: made
      ? own.created.map((c) => (c === made.card ? finishMade(c, w.plan) : c))
      : own.created,
    emails: own.emails,
    mentions: own.mentions,
    resolve: own.resolve,
    related: own.run.related.slice(relatedFrom),
  };
}

// The card a Create Card makes, as the steps after it left it: its type, column and fields, and their threads.
function finishMade(card: PlannedCard, plan: Plan): PlannedCard {
  const { status, ...fields } = plan.card.fields;
  const threads =
    plan.comments.length || plan.emails.length || plan.mentions.length || plan.resolve
      ? {
          then: {
            comments: plan.comments,
            emails: plan.emails,
            mentions: plan.mentions,
            resolve: plan.resolve,
          },
        }
      : {};
  return {
    ...card,
    type: plan.card.type,
    ...(typeof status === 'string' ? { status } : {}),
    fields,
    ...threads,
  };
}
