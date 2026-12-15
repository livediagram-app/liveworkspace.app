import { describe, expect, it } from 'vitest';
import { item } from './test-items';
import { ITEM_TYPES, type ItemTypeDef } from './item-types';
import {
  CONDITION_OPS,
  conditionBroken,
  conditionFieldsOf,
  conditionMet,
  conditionText,
  entryConditionsRefused,
  entryRefusalText,
  hiddenTabFields,
  readEntryConditions,
  readFieldCondition,
  tabShown,
  unmetEntryConditions,
  type FieldCondition,
} from './field-conditions';
import { validateItemTypeCatalogue, ITEM_TYPE_CATALOGUE_VERSION } from './type-catalogue';
import { missingRequiredFields, requiredCleared } from './required-fields';
import { statusEntryRefusal, writtenItemsRefusal } from './write-checks';
import { withInheritance } from './type-inheritance';
import { mergeTypeStatuses } from './type-statuses';

// docs/specs/026-plan/card-conditions.md: one test of a card's own field.
const task = ITEM_TYPES.find((t) => t.id === 'task')!;
const type: ItemTypeDef = {
  ...task,
  fields: [
    ...task.fields,
    'start',
    'f-poc',
    'f-stage',
    'f-areas',
    'f-notes',
    'f-cost',
    'f-when',
    'f-owner',
    'f-link',
    'f-tags',
    'f-site',
    'f-total',
  ],
  custom: [
    ...(task.custom ?? []),
    { id: 'f-poc', label: 'POC Needed', kind: 'checkbox' },
    { id: 'f-stage', label: 'Stage', kind: 'choice', options: ['Alpha', 'Beta'] },
    { id: 'f-areas', label: 'Areas', kind: 'multichoice', options: ['UI', 'API'] },
    { id: 'f-notes', label: 'Notes', kind: 'longtext' },
    { id: 'f-cost', label: 'Cost', kind: 'currency' },
    { id: 'f-when', label: 'When', kind: 'date' },
    { id: 'f-owner', label: 'Owner', kind: 'person', multiple: true },
    { id: 'f-link', label: 'Spec', kind: 'card', linkType: 'task' },
    { id: 'f-tags', label: 'Tags', kind: 'labels' },
    { id: 'f-site', label: 'Site', kind: 'link' },
    { id: 'f-total', label: 'Total', kind: 'calculated', calculation: 'childCount' },
  ],
};
const met = (c: FieldCondition, fields: Record<string, unknown>) =>
  conditionMet(type, c, fields as never);

describe('the fields a condition can test', () => {
  it('offers only the kinds it can test, by their names, in the type order', () => {
    const offered = conditionFieldsOf(type);
    expect(offered.map((f) => f.field)).toEqual([
      'title',
      'description',
      'status',
      'assignee',
      'parent',
      'priority',
      'estimate',
      'due',
      'labels',
      'start',
      'f-poc',
      'f-stage',
      'f-areas',
      'f-notes',
      'f-cost',
      'f-when',
      'f-owner',
      'f-link',
      'f-tags',
    ]);
    // A link, a calculated field, the checklist and comments can't be tested.
    expect(
      offered.some((f) => ['f-site', 'f-total', 'checklist', 'comments'].includes(f.field)),
    ).toBe(false);
    expect(offered.find((f) => f.field === 'f-poc')).toEqual({
      field: 'f-poc',
      label: 'POC Needed',
      kind: 'checkbox',
    });
    expect(offered.find((f) => f.field === 'due')?.label).toBe('Due Date');
  });
});

describe('each operator per field kind', () => {
  it('checkbox: is ticked, is not ticked', () => {
    expect(CONDITION_OPS.checkbox).toEqual(['ticked', 'not_ticked']);
    expect(met({ field: 'f-poc', op: 'ticked' }, { 'f-poc': true })).toBe(true);
    expect(met({ field: 'f-poc', op: 'ticked' }, {})).toBe(false);
    expect(met({ field: 'f-poc', op: 'not_ticked' }, {})).toBe(true);
    expect(met({ field: 'f-poc', op: 'not_ticked' }, { 'f-poc': true })).toBe(false);
  });

  it('choice: is, is not, is any of, empty', () => {
    const f = { 'f-stage': 'Beta' };
    expect(met({ field: 'f-stage', op: 'is', value: 'beta' }, f)).toBe(true);
    expect(met({ field: 'f-stage', op: 'is', value: 'Alpha' }, f)).toBe(false);
    expect(met({ field: 'f-stage', op: 'is_not', value: 'Alpha' }, f)).toBe(true);
    expect(met({ field: 'f-stage', op: 'any_of', value: ['Alpha', 'Beta'] }, f)).toBe(true);
    expect(met({ field: 'f-stage', op: 'any_of', value: ['Alpha'] }, f)).toBe(false);
    expect(met({ field: 'f-stage', op: 'empty' }, {})).toBe(true);
    expect(met({ field: 'f-stage', op: 'not_empty' }, f)).toBe(true);
  });

  it('multichoice: is holds the option; is any of holds one of them', () => {
    const f = { 'f-areas': ['UI', 'API'] };
    expect(met({ field: 'f-areas', op: 'is', value: 'API' }, f)).toBe(true);
    expect(met({ field: 'f-areas', op: 'is_not', value: 'API' }, f)).toBe(false);
    expect(met({ field: 'f-areas', op: 'is_not', value: 'Docs' }, f)).toBe(true);
    expect(met({ field: 'f-areas', op: 'any_of', value: ['Docs', 'ui'] }, f)).toBe(true);
    expect(met({ field: 'f-areas', op: 'empty' }, { 'f-areas': [] })).toBe(true);
  });

  it('text and long text: empty, not empty, contains (any case)', () => {
    expect(met({ field: 'f-notes', op: 'empty' }, { 'f-notes': '  ' })).toBe(true);
    expect(met({ field: 'f-notes', op: 'not_empty' }, { 'f-notes': 'x' })).toBe(true);
    expect(
      met({ field: 'f-notes', op: 'contains', value: 'POC' }, { 'f-notes': 'a poc run' }),
    ).toBe(true);
    expect(met({ field: 'f-notes', op: 'contains', value: 'zz' }, { 'f-notes': 'a poc' })).toBe(
      false,
    );
    expect(met({ field: 'title', op: 'contains', value: 'x' }, { title: 3 })).toBe(false);
  });

  it('number and estimate: =, !=, >, <, empty', () => {
    expect(met({ field: 'estimate', op: 'eq', value: 3 }, { estimate: 3 })).toBe(true);
    expect(met({ field: 'estimate', op: 'ne', value: 3 }, { estimate: 5 })).toBe(true);
    expect(met({ field: 'estimate', op: 'gt', value: 3 }, { estimate: 5 })).toBe(true);
    expect(met({ field: 'estimate', op: 'lt', value: 3 }, { estimate: 5 })).toBe(false);
    expect(met({ field: 'f-cost', op: 'lt', value: 100 }, { 'f-cost': 50 })).toBe(true);
    // A missing number meets only "is not".
    expect(met({ field: 'f-cost', op: 'gt', value: 1 }, {})).toBe(false);
    expect(met({ field: 'f-cost', op: 'ne', value: 1 }, {})).toBe(true);
    expect(met({ field: 'f-cost', op: 'empty' }, {})).toBe(true);
    expect(met({ field: 'f-cost', op: 'not_empty' }, { 'f-cost': 0 })).toBe(true);
  });

  it('date: before, after, empty, by the day', () => {
    expect(met({ field: 'due', op: 'before', value: '2026-12-20' }, { due: '2026-12-19' })).toBe(
      true,
    );
    expect(
      met({ field: 'f-when', op: 'after', value: '2026-12-20' }, { 'f-when': '2026-12-21T09:00' }),
    ).toBe(true);
    expect(met({ field: 'due', op: 'after', value: '2026-12-20' }, { due: '2026-12-20' })).toBe(
      false,
    );
    expect(met({ field: 'due', op: 'before', value: '2026-12-20' }, {})).toBe(false);
    expect(met({ field: 'start', op: 'empty' }, {})).toBe(true);
  });

  it('person and card fields: empty, not empty, includes', () => {
    const ann = { id: 'p-ann', name: 'Ann', color: '#000000' };
    expect(met({ field: 'assignee', op: 'includes', value: 'p-ann' }, { assignee: ann })).toBe(
      true,
    );
    expect(met({ field: 'f-owner', op: 'includes', value: 'p-bob' }, { 'f-owner': [ann] })).toBe(
      false,
    );
    expect(met({ field: 'f-owner', op: 'not_empty' }, { 'f-owner': [ann] })).toBe(true);
    expect(met({ field: 'f-link', op: 'includes', value: 'c1' }, { 'f-link': 'c1' })).toBe(true);
    expect(met({ field: 'parent', op: 'empty' }, {})).toBe(true);
  });

  it('status, priority and labels', () => {
    expect(met({ field: 'status', op: 'is', value: 'todo' }, { status: 'todo' })).toBe(true);
    expect(met({ field: 'status', op: 'any_of', value: ['a', 'b'] }, { status: 'c' })).toBe(false);
    expect(met({ field: 'priority', op: 'is_not', value: 'low' }, { priority: 'high' })).toBe(true);
    expect(met({ field: 'priority', op: 'empty' }, {})).toBe(true);
    expect(met({ field: 'labels', op: 'includes', value: 'Bug' }, { labels: ['bug'] })).toBe(true);
    expect(met({ field: 'f-tags', op: 'empty' }, { 'f-tags': [] })).toBe(true);
  });
});

describe('a broken condition', () => {
  it('is ignored: a field gone, one that cannot be tested, or an operator its kind lacks', () => {
    const gone = { field: 'f-gone', op: 'ticked' } as const;
    expect(conditionBroken(type, gone)).toBe(true);
    expect(conditionMet(type, gone, {})).toBe(true);
    expect(conditionBroken(type, { field: 'f-site', op: 'empty' })).toBe(true);
    expect(conditionBroken(type, { field: 'f-poc', op: 'contains', value: 'x' })).toBe(true);
    expect(conditionBroken(type, { field: 'f-poc', op: 'ticked' })).toBe(false);
  });
});

describe('reading a condition', () => {
  it('keeps one of the right shape and refuses anything else', () => {
    expect(readFieldCondition({ field: 'f-poc', op: 'ticked', value: 'x' })).toEqual({
      field: 'f-poc',
      op: 'ticked',
    });
    expect(readFieldCondition({ field: 'f-a', op: 'any_of', value: ['A', 'A', 'B'] })).toEqual({
      field: 'f-a',
      op: 'any_of',
      value: ['A', 'B'],
    });
    expect(readFieldCondition({ field: 'estimate', op: 'gt', value: 2 })).toEqual({
      field: 'estimate',
      op: 'gt',
      value: 2,
    });
    expect(readFieldCondition({ field: 'due', op: 'before', value: '2026-1-1' })).toBeNull();
    expect(readFieldCondition({ field: 'estimate', op: 'gt', value: '2' })).toBeNull();
    expect(readFieldCondition({ field: 'f-a', op: 'any_of', value: [] })).toBeNull();
    expect(readFieldCondition({ field: 'f-a', op: 'is', value: ' ' })).toBeNull();
    expect(readFieldCondition({ field: 'Bad Id', op: 'empty' })).toBeNull();
    expect(readFieldCondition({ field: 'f-a', op: 'nope' })).toBeNull();
    expect(readFieldCondition('x')).toBeNull();
    expect(readEntryConditions({ todo: [{ field: 'f-a', op: 'empty' }], done: [] }, 64)).toEqual({
      todo: [{ field: 'f-a', op: 'empty' }],
    });
    expect(readEntryConditions({ todo: [{ field: 'f-a', op: 'nope' }] }, 64)).toBeNull();
    expect(
      readEntryConditions({ todo: new Array(5).fill({ field: 'f-a', op: 'empty' }) }, 64),
    ).toBeNull();
    expect(readEntryConditions([], 64)).toBeNull();
  });
});

describe('Show When', () => {
  const poc = {
    id: 't-poc',
    label: 'POC',
    fields: ['f-notes'],
    showWhen: { field: 'f-poc', op: 'ticked' } as const,
  };
  it('shows a tab only while its condition holds; no condition and Overview always show', () => {
    expect(tabShown(type, poc, {})).toBe(false);
    expect(tabShown(type, poc, { 'f-poc': true })).toBe(true);
    expect(tabShown(type, { id: 't-more', label: 'More', fields: [] }, {})).toBe(true);
    expect(tabShown(type, { ...poc, id: 't-overview' }, {})).toBe(true);
    // Its field deleted from the type: it falls back to always showing.
    expect(tabShown({ ...type, fields: type.fields.filter((f) => f !== 'f-poc') }, poc, {})).toBe(
      true,
    );
  });

  it('keeps a hidden tab out of the required check, never its values', () => {
    const required: ItemTypeDef = {
      ...type,
      custom: type.custom!.map((f) => (f.id === 'f-notes' ? { ...f, required: true } : f)),
      tabs: [poc],
    };
    expect([...hiddenTabFields(required, {})]).toEqual(['f-notes']);
    expect(missingRequiredFields(required, {})).toEqual([]);
    expect(missingRequiredFields(required, { 'f-poc': true }).map((f) => f.id)).toEqual([
      'f-notes',
    ]);
    expect(requiredCleared(required, { 'f-notes': 'a' }, {})).toBeUndefined();
    expect(
      requiredCleared(required, { 'f-notes': 'a', 'f-poc': true }, { 'f-poc': true })?.id,
    ).toBe('f-notes');
  });

  it('reads with the catalogue: refused on Overview by a write, dropped by a read', () => {
    const tabs = [{ id: 't-overview', label: 'Overview', fields: ['description'] }, { ...poc }];
    const read = validateItemTypeCatalogue({
      version: ITEM_TYPE_CATALOGUE_VERSION,
      types: [{ ...type, tabs }],
    });
    expect(read.ok && read.catalogue.types[0]!.tabs![1]!.showWhen).toEqual({
      field: 'f-poc',
      op: 'ticked',
    });
    const onOverview = [{ ...tabs[0]!, showWhen: poc.showWhen }, { ...poc }];
    const refused = validateItemTypeCatalogue(
      { version: ITEM_TYPE_CATALOGUE_VERSION, types: [{ ...type, tabs: onOverview }] },
      { newerFields: 'refuse' },
    );
    expect(refused).toEqual({ ok: false, reason: 'types[0].tabs[0].showWhen' });
    const dropped = validateItemTypeCatalogue({
      version: ITEM_TYPE_CATALOGUE_VERSION,
      types: [{ ...type, tabs: onOverview }],
    });
    expect(dropped.ok && dropped.catalogue.types[0]!.tabs![0]!.showWhen).toBeUndefined();
    // An older card type, saved before conditions, reads with none.
    const older = validateItemTypeCatalogue({
      version: ITEM_TYPE_CATALOGUE_VERSION,
      types: [task],
    });
    expect(older.ok && older.catalogue.types[0]!.entryConditions).toBeUndefined();
  });
});

describe('Entry Rules', () => {
  const rules: ItemTypeDef = {
    ...type,
    statuses: ['todo', 'poc', 'done'],
    entryConditions: {
      poc: [
        { field: 'f-poc', op: 'ticked' },
        { field: 'estimate', op: 'gt', value: 2 },
      ],
    },
  };
  it('lists what a card misses, and words the refusal', () => {
    const unmet = unmetEntryConditions(rules, 'poc', { estimate: 3 });
    expect(unmet).toEqual([{ field: 'f-poc', op: 'ticked' }]);
    expect(unmetEntryConditions(rules, 'done', {})).toEqual([]);
    expect(entryRefusalText(rules, unmet, 'POC')).toBe(
      "Can't move into POC until POC Needed is ticked",
    );
    expect(entryRefusalText(rules, unmetEntryConditions(rules, 'poc', {}))).toBe(
      "Can't move into that state until POC Needed is ticked and Estimate is more than 2",
    );
    expect(
      conditionText(rules, { field: 'priority', op: 'any_of', value: ['high', 'urgent'] }),
    ).toBe('Priority is any of High or Urgent');
    expect(
      conditionText(
        rules,
        { field: 'status', op: 'is', value: 'poc' },
        { status: (s) => (s === 'poc' ? 'Proof' : undefined) },
      ),
    ).toBe('Status is Proof');
    expect(conditionText(rules, { field: 'f-notes', op: 'contains', value: 'x' })).toBe(
      'Notes contains "x"',
    );
  });

  it('is the one check: only a change of status, never an undo, a restore or a move to the Trash', () => {
    const was = { ...item({ title: 'A', status: 'todo' }), type: rules.id };
    const next = { ...was, fields: { ...was.fields, status: 'poc' } };
    const opts = { undo: false, restored: false, trashed: false };
    expect(entryConditionsRefused(rules, next, was, opts)).toHaveLength(2);
    expect(entryConditionsRefused(rules, next, was, { ...opts, undo: true })).toEqual([]);
    expect(entryConditionsRefused(rules, next, was, { ...opts, restored: true })).toEqual([]);
    expect(entryConditionsRefused(rules, next, was, { ...opts, trashed: true })).toEqual([]);
    expect(entryConditionsRefused(rules, next, next, opts)).toEqual([]);
    // Met once the field is ticked: the move works straight away.
    const ready = { ...next, fields: { ...next.fields, 'f-poc': true, estimate: 5 } };
    expect(entryConditionsRefused(rules, ready, was, opts)).toEqual([]);

    const types = [rules];
    expect(statusEntryRefusal(types, next, was, false)).toBe(
      "Can't move into that state until POC Needed is ticked and Estimate is more than 2",
    );
    const move = { kind: 'move' as const, id: was.id, move: { status: 'poc' } };
    expect(writtenItemsRefusal(move, [was], [next], types)).toEqual({
      error: 'status_condition',
      id: was.id,
      field: 'status',
      message: "Can't move into that state until POC Needed is ticked and Estimate is more than 2",
    });
    expect(writtenItemsRefusal({ ...move, undo: true }, [was], [next], types)).toBeNull();
    // A card put back from the Trash into the state it was trashed from.
    const trashed = { ...was, fields: { status: 'trash', trashedFrom: 'poc' } };
    expect(
      statusEntryRefusal(types, { ...trashed, fields: { status: 'poc' } }, trashed, false),
    ).toBeNull();
  });

  it('reads and inherits with the type, and follows a merged state', () => {
    const read = validateItemTypeCatalogue({
      version: ITEM_TYPE_CATALOGUE_VERSION,
      types: [rules],
    });
    expect(read.ok && read.catalogue.types[0]!.entryConditions).toEqual(rules.entryConditions);
    const refused = validateItemTypeCatalogue(
      {
        version: ITEM_TYPE_CATALOGUE_VERSION,
        types: [{ ...rules, entryConditions: { poc: [{ field: 'f-poc', op: 'nope' }] } }],
      },
      { newerFields: 'refuse' },
    );
    expect(refused).toEqual({ ok: false, reason: 'types[0].entryConditions' });
    const heir = withInheritance([
      rules,
      {
        id: 'spike',
        label: 'Spike',
        newTitle: 'New spike',
        glyph: 'task',
        color: '#000000',
        fields: ['title', 'status'],
        inherits: rules.id,
      },
    ])[1]!;
    expect(heir.entryConditions).toEqual(rules.entryConditions);
    const merged = mergeTypeStatuses(
      { version: ITEM_TYPE_CATALOGUE_VERSION, types: [rules] },
      new Map([['poc', 'todo']]),
    );
    expect(merged?.types[0]!.entryConditions).toEqual({ todo: rules.entryConditions!['poc'] });
  });
});
