import { describe, expect, it } from 'vitest';
import { ITEM_TYPES, type ItemTypeDef } from './item-types';
import { ITEM_TYPE_CATALOGUE_VERSION, type ItemTypeCatalogue } from './type-catalogue';
import { applyCardTypeChanges } from './type-changes';
import { listedCondition } from './type-change-conditions';

// docs/specs/026-plan/card-conditions.md "Agents": change_card_types sets, keeps and clears a tab's showWhen and a
// state's Entry Rules, refusing them on Overview and Details and naming what a condition can be.
const task = ITEM_TYPES.find((t) => t.id === 'task')!;
const WORK: ItemTypeDef = {
  ...task,
  id: 'work',
  label: 'Work',
  fields: [...task.fields, 'f-poc', 'f-plan', 'f-site'],
  custom: [
    ...(task.custom ?? []),
    { id: 'f-poc', label: 'POC Needed', kind: 'checkbox' },
    { id: 'f-plan', label: 'POC Plan', kind: 'longtext' },
    { id: 'f-site', label: 'Site', kind: 'link' },
  ],
  tabs: [
    { id: 't-overview', label: 'Overview', fields: ['description'] },
    { id: 't-poc', label: 'POC', fields: ['f-plan'] },
  ],
};
const stored: ItemTypeCatalogue = { version: ITEM_TYPE_CATALOGUE_VERSION, types: [WORK] };
const statuses = [
  { status: 'todo', name: 'To Do' },
  { status: 'poc', name: 'Proof of Concept' },
  { status: 'done', name: 'Done' },
];
const tabs = (showWhen?: unknown) => [
  { name: 'Overview', fields: ['Description'] },
  { name: 'POC', fields: ['POC Plan'], ...(showWhen === undefined ? {} : { showWhen }) },
];
const apply = (change: Record<string, unknown>, from = stored) =>
  applyCardTypeChanges(from, [{ op: 'set', type: 'Work', ...change } as never], statuses);
const typeOf = (r: ReturnType<typeof apply>) => (r.ok ? r.catalogue!.types[0]! : null);

describe('a tab’s showWhen from an agent', () => {
  it('sets one by field name, keeps it when left out, and clears it with null', () => {
    const set = apply({ tabs: tabs({ field: 'POC Needed', op: 'is ticked' }) });
    expect(typeOf(set)?.tabs?.[1]?.showWhen).toEqual({ field: 'f-poc', op: 'ticked' });
    const kept = apply({ tabs: tabs() }, set.ok ? set.catalogue! : stored);
    expect(typeOf(kept)?.tabs?.[1]?.showWhen).toEqual({ field: 'f-poc', op: 'ticked' });
    const cleared = apply({ tabs: tabs(null) }, set.ok ? set.catalogue! : stored);
    expect(typeOf(cleared)?.tabs?.[1]?.showWhen).toBeUndefined();
  });

  it('refuses one on Overview or Details, a field the type lacks, one that can’t be tested, or a wrong operator', () => {
    const overview = apply({
      tabs: [
        {
          name: 'Overview',
          fields: ['Description'],
          showWhen: { field: 'POC Needed', op: 'ticked' },
        },
      ],
    });
    expect(overview).toMatchObject({
      ok: false,
      message: 'Overview always shows: it takes no showWhen.',
    });
    const details = apply({
      tabs: [
        { name: 'Details', fields: ['POC Plan'], showWhen: { field: 'POC Needed', op: 'ticked' } },
      ],
    });
    expect(details).toMatchObject({
      ok: false,
      message: 'Details always shows: it takes no showWhen.',
    });
    expect(apply({ tabs: tabs({ field: 'Nope', op: 'ticked' }) })).toMatchObject({
      ok: false,
      message: 'The POC tab\'s showWhen: Work cards have no "Nope".',
    });
    const site = apply({ tabs: tabs({ field: 'Site', op: 'empty' }) });
    expect(!site.ok && site.message).toMatch(/^The POC tab's showWhen: Site can't be tested\./);
    expect(
      apply({ tabs: tabs({ field: 'POC Needed', op: 'contains', value: 'x' }) }),
    ).toMatchObject({
      ok: false,
      message: "The POC tab's showWhen: POC Needed takes ticked, not_ticked.",
    });
    expect(apply({ tabs: tabs({ field: 'Estimate', op: '>', value: 'x' }) })).toMatchObject({
      ok: false,
      message: "The POC tab's showWhen: Estimate is more than needs a number.",
    });
  });
});

describe('a state’s Entry Rules from an agent', () => {
  it('sets them by column name, words them back, and clears them with an empty list', () => {
    const set = apply({
      entryRules: [
        {
          state: 'Proof of Concept',
          rules: [
            { field: 'POC Needed', op: 'ticked' },
            { field: 'Priority', op: 'any_of', value: ['High', 'urgent'] },
            { field: 'Status', op: 'is_not', value: 'Done' },
            { field: 'Estimate', op: '>', value: '2' },
          ],
        },
      ],
    });
    const type = typeOf(set)!;
    expect(type.entryConditions).toEqual({
      poc: [
        { field: 'f-poc', op: 'ticked' },
        { field: 'priority', op: 'any_of', value: ['high', 'urgent'] },
        { field: 'status', op: 'is_not', value: 'done' },
        { field: 'estimate', op: 'gt', value: 2 },
      ],
    });
    expect(listedCondition(type, type.entryConditions!['poc']![2]!, statuses)).toEqual({
      field: 'Status',
      op: 'is_not',
      value: 'Done',
      text: 'Status is not Done',
    });
    const cleared = apply(
      { entryRules: [{ state: 'poc', rules: [] }] },
      set.ok ? set.catalogue! : stored,
    );
    expect(typeOf(cleared)?.entryConditions).toBeUndefined();
  });

  it('refuses a state that is not a column, too many rules, a bad priority and an inherited type’s', () => {
    expect(apply({ entryRules: [{ state: 'Nowhere', rules: [] }] }).ok).toBe(false);
    const five = new Array(5).fill({ field: 'POC Needed', op: 'ticked' });
    expect(apply({ entryRules: [{ state: 'poc', rules: five }] })).toMatchObject({
      ok: false,
      message: 'A state has up to 4 Entry Rules.',
    });
    expect(
      apply({
        entryRules: [{ state: 'poc', rules: [{ field: 'Priority', op: 'is', value: 'Huge' }] }],
      }),
    ).toMatchObject({ ok: false, message: 'Priority is one of urgent, high, medium, low.' });
    const heir = applyCardTypeChanges(
      stored,
      [
        {
          op: 'add',
          name: 'Spike',
          inherits: 'Work',
          entryRules: [{ state: 'poc', rules: [] }],
        } as never,
      ],
      statuses,
    );
    expect(heir).toMatchObject({
      ok: false,
      message: expect.stringContaining('Entry Rules from Work'),
    });
  });
});
