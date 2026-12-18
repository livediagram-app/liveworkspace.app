import { describe, expect, it } from 'vitest';
import {
  CROSS_PLAN_UNREADABLE,
  crossPlanAdded,
  crossPlanCalcRefusal,
  crossPlanFieldsOf,
  crossPlanIdsOf,
  crossPlanLinksOf,
  crossPlanOf,
  crossPlanRuleRefusal,
  hasCrossPlanFields,
  isCrossPlanField,
} from './cross-plan-links';
import {
  ITEM_TYPES,
  linkTypesOf,
  storedLinkTypesOf,
  type CustomFieldDef,
  type ItemTypeDef,
} from './item-types';
import { validateItemTypeCatalogue, ITEM_TYPE_CATALOGUE_VERSION } from './type-catalogue';
import { blockingIndexOf } from './blocked-by';
import { linkCandidates } from './card-links';
import { rollupProblem, lookupThroughOptions } from './rollup-fields';
import { formulaScopeOf } from './formula/references';
import { laneFieldsOf } from './board-lane-fields';
import { applyCardTypeChanges } from './type-changes';
import { resolveFields, crossPlanKey } from './plan-names';
import { setFieldRefusal, ruleSetsFields } from './automation/set-field-check';
import type { AutomationRuleBody } from './automation/types';
import { item } from './test-items';

// change_card_types as the agents run it, with no columns or cards to name.
const apply = (
  stored: Parameters<typeof applyCardTypeChanges>[0],
  changes: Parameters<typeof applyCardTypeChanges>[1],
) => applyCardTypeChanges(stored, changes, []);

// docs/specs/026-plan/item-types.md "Card fields across plans".

const WORK_ITEMS: CustomFieldDef = {
  id: 'f-work-items',
  label: 'Work Items',
  kind: 'card',
  linkType: 'work-item',
  linkTypes: ['work-item', 'bug'],
  linkPlan: 'plan-tracker',
  multiple: true,
};
const WAITS_ON: CustomFieldDef = {
  id: 'f-waits',
  label: 'Waits On',
  kind: 'card',
  linkType: 'work-item',
  linkPlan: 'plan-tracker',
  multiple: true,
  blocks: true,
};
const LOCAL: CustomFieldDef = { id: 'f-local', label: 'Local', kind: 'card', linkType: 'task' };
const BASE = ITEM_TYPES.find((t) => t.id === 'task')!;
const TASK: ItemTypeDef = {
  ...BASE,
  fields: [...BASE.fields, WORK_ITEMS.id, WAITS_ON.id, LOCAL.id],
  custom: [...(BASE.custom ?? []), WORK_ITEMS, WAITS_ON, LOCAL],
};
const TYPES: readonly ItemTypeDef[] = [TASK, ...ITEM_TYPES.filter((t) => t.id !== 'task')];

describe('the model', () => {
  it('reads a cross-plan field as linking to none of this plan’s types', () => {
    expect(linkTypesOf(WORK_ITEMS)).toEqual([]);
    expect(storedLinkTypesOf(WORK_ITEMS)).toEqual(['work-item', 'bug']);
    expect(linkTypesOf(LOCAL)).toEqual(['task']);
    expect(crossPlanOf(WORK_ITEMS)).toEqual({ plan: 'plan-tracker', types: ['work-item', 'bug'] });
    expect(crossPlanOf(LOCAL)).toBeNull();
    expect(crossPlanOf(undefined)).toBeNull();
    expect(crossPlanOf({ ...WORK_ITEMS, kind: 'text' })).toBeNull();
    expect(isCrossPlanField(WORK_ITEMS)).toBe(true);
    expect(isCrossPlanField(LOCAL)).toBe(false);
    expect(crossPlanFieldsOf(TASK).map((f) => f.id)).toEqual([WORK_ITEMS.id, WAITS_ON.id]);
    // A field taken off the type links nowhere.
    expect(crossPlanFieldsOf({ ...TASK, fields: BASE.fields })).toEqual([]);
    expect(hasCrossPlanFields(TYPES)).toBe(true);
    expect(hasCrossPlanFields(ITEM_TYPES)).toBe(false);
    expect(CROSS_PLAN_UNREADABLE).toBe("A card in a plan you can't open");
  });

  it('keeps linkPlan on a Card field and refuses a malformed one', () => {
    const catalogue = (field: Record<string, unknown>) => ({
      version: ITEM_TYPE_CATALOGUE_VERSION,
      types: [{ ...TASK, custom: [field], fields: [...BASE.fields, field['id']] }],
    });
    const ok = validateItemTypeCatalogue(catalogue({ ...WORK_ITEMS }), { newerFields: 'refuse' });
    expect(ok.ok && ok.catalogue.types[0]!.custom![0]!.linkPlan).toBe('plan-tracker');
    const bad = validateItemTypeCatalogue(catalogue({ ...WORK_ITEMS, linkPlan: 'a/b' }), {
      newerFields: 'refuse',
    });
    expect(bad).toMatchObject({ ok: false, reason: 'types[0].custom[0].linkPlan' });
    expect(validateItemTypeCatalogue(catalogue({ ...WORK_ITEMS, linkPlan: 7 })).ok).toBe(false);
  });
});

describe('links a card holds', () => {
  const a = item({ title: 'F-4', [WORK_ITEMS.id]: ['w1', 'w2', 'w1'], [LOCAL.id]: 'x' });
  it('lists each link into another plan once, and every id by plan', () => {
    expect(crossPlanLinksOf(a, TASK)).toEqual([
      { field: WORK_ITEMS.id, plan: 'plan-tracker', id: 'w1' },
      { field: WORK_ITEMS.id, plan: 'plan-tracker', id: 'w2' },
    ]);
    const b = item({ title: 'B', [WAITS_ON.id]: ['w3'] });
    const ids = crossPlanIdsOf([a, b, item({ title: 'C' })], (id) =>
      TYPES.find((t) => t.id === id)!,
    );
    expect([...ids.get('plan-tracker')!]).toEqual(['w1', 'w2', 'w3']);
  });

  it('answers the ids a write adds, never the ones it keeps or removes', () => {
    const before = item({ [WORK_ITEMS.id]: ['w1', 'w2'] });
    expect(crossPlanAdded(TASK, before, { fields: { [WORK_ITEMS.id]: ['w2', 'w3'] } })).toEqual([
      { field: WORK_ITEMS, ids: ['w3'] },
    ]);
    expect(crossPlanAdded(TASK, before, { fields: { [WORK_ITEMS.id]: ['w1'] } })).toEqual([]);
    // A create adds every id it gives.
    expect(crossPlanAdded(TASK, undefined, { fields: { [WAITS_ON.id]: ['w9'] } })).toEqual([
      { field: WAITS_ON, ids: ['w9'] },
    ]);
  });

  it('is never a candidate, child or lane of this plan', () => {
    // A card of this plan whose type id the other plan shares is no candidate.
    expect(
      linkCandidates(
        [item({ title: 'Here' }, { type: 'work-item' })],
        linkTypesOf(WORK_ITEMS),
        'x',
      ),
    ).toEqual([]);
    expect(laneFieldsOf(TYPES).some((f) => f.id === WORK_ITEMS.id)).toBe(false);
    expect(laneFieldsOf(TYPES).some((f) => f.id === LOCAL.id)).toBe(true);
  });
});

describe('Blocked By across plans', () => {
  const done = (s: string | undefined) => s === 'done';
  const waiting = item({ title: 'Waits', status: 'todo', [WAITS_ON.id]: ['w1', 'w2', 'w3'] });
  it('counts a blocker open while its brief says so, and ignores the rest', () => {
    const states: Record<string, boolean | null> = { w1: true, w2: false, w3: null };
    const index = blockingIndexOf([waiting], TYPES, done, (plan, id) =>
      plan === 'plan-tracker' ? states[id]! : null,
    );
    expect(index.open.get(waiting.id)).toBe(1);
    // Never this plan's lists.
    expect(index.blockers.get(waiting.id)).toBeUndefined();
  });
  it('blocks nothing with no briefs', () => {
    expect(blockingIndexOf([waiting], TYPES, done).open.get(waiting.id)).toBeUndefined();
  });
});

describe('calculations stay within one plan', () => {
  it('refuses a Lookup through a cross-plan field and leaves it out of Through', () => {
    expect(lookupThroughOptions(TASK).map((o) => o.id)).not.toContain(WORK_ITEMS.id);
    expect(lookupThroughOptions(TASK).map((o) => o.id)).toContain(LOCAL.id);
    const lookup: CustomFieldDef = {
      id: 'f-l',
      label: 'Fix Due',
      kind: 'calculated',
      calculation: 'lookup',
      through: WORK_ITEMS.id,
      source: 'due',
    };
    expect(rollupProblem(lookup, TASK, TYPES)).toBe(crossPlanCalcRefusal('Work Items'));
    expect(crossPlanCalcRefusal('Work Items')).toBe(
      "Calculations read this plan's cards only: Work Items links to cards in another plan.",
    );
  });

  it('refuses a Formula naming one, with the reason', () => {
    expect(formulaScopeOf(TASK).unreadable.get('work items')).toBe(
      crossPlanCalcRefusal('Work Items'),
    );
  });

  it('refuses a Lookup through one in change_card_types', () => {
    const r = apply({ version: ITEM_TYPE_CATALOGUE_VERSION, types: TYPES }, [
      {
        op: 'set',
        type: 'Task',
        addCustom: [
          {
            name: 'Fix Due',
            kind: 'calculated',
            calculation: 'lookup',
            through: 'Work Items',
            source: 'Due',
          },
        ],
      },
    ]);
    expect(r).toMatchObject({ ok: false, message: crossPlanCalcRefusal('Work Items') });
  });
});

describe('change_card_types', () => {
  it('makes a field linking to another plan by its type ids, and moves it back', () => {
    const made = apply({ version: ITEM_TYPE_CATALOGUE_VERSION, types: TYPES }, [
      {
        op: 'set',
        type: 'Task',
        addCustom: [
          {
            name: 'Fixes',
            kind: 'card',
            linkPlan: 'plan-tracker',
            linkTypes: ['work-item'],
            multiple: true,
          },
        ],
      },
    ]);
    if (!made.ok) throw new Error(made.message);
    const field = made
      .catalogue!.types.find((t) => t.id === 'task')!
      .custom!.find((f) => f.label === 'Fixes')!;
    expect(field).toMatchObject({ linkPlan: 'plan-tracker', linkType: 'work-item' });
    const back = apply(made.catalogue, [
      {
        op: 'set',
        type: 'Task',
        editCustom: [{ field: 'Fixes', linkPlan: 'this', linkTypes: ['Task'] }],
      },
    ]);
    if (!back.ok) throw new Error(back.message);
    const moved = back
      .catalogue!.types.find((t) => t.id === 'task')!
      .custom!.find((f) => f.label === 'Fixes')!;
    expect(moved.linkPlan).toBeUndefined();
    expect(moved.linkType).toBe('task');
  });

  it('refuses a plan change without types, a bad plan id and a plan on another kind', () => {
    const base = { version: ITEM_TYPE_CATALOGUE_VERSION, types: TYPES };
    expect(
      apply(base, [{ op: 'set', type: 'Task', editCustom: [{ field: 'Local', linkPlan: 'p2' }] }]),
    ).toMatchObject({
      ok: false,
      message: '"Local" changes plan: give linkTypes, its card types there.',
    });
    expect(
      apply(base, [
        {
          op: 'set',
          type: 'Task',
          addCustom: [{ name: 'X', kind: 'card', linkPlan: 'a b', linkTypes: ['t'] }],
        },
      ]),
    ).toMatchObject({ ok: false });
    expect(
      apply(base, [
        { op: 'set', type: 'Task', addCustom: [{ name: 'Y', kind: 'text', linkPlan: 'p2' }] },
      ]),
    ).toMatchObject({ ok: false });
  });
});

describe('agents set a cross-plan field by its ref', () => {
  const naming = {
    statuses: [],
    items: [],
    crossPlan: new Map([
      [
        'plan-tracker',
        new Map([
          [crossPlanKey('WI-1908'), 'w1'],
          ['#1909', 'w2'],
        ]),
      ],
    ]),
  };
  it('takes what the caller found there, and refuses an unknown one', () => {
    const r = resolveFields({ 'Work Items': 'WI-1908, #1909' }, TASK, naming);
    expect(r).toMatchObject({ ok: true, fields: { [WORK_ITEMS.id]: ['w1', 'w2'] } });
    const bad = resolveFields({ 'Work Items': 'WI-7' }, TASK, naming);
    expect(bad).toMatchObject({ ok: false });
    expect(bad.ok ? '' : bad.message).toContain(
      '"WI-7" is no card in the plan Work Items links to',
    );
  });
});

describe('rules stay within one plan', () => {
  const rule = (step: Record<string, unknown>) =>
    ({ trigger: { kind: 'created' }, steps: [step] }) as unknown as AutomationRuleBody;
  it('refuses a step setting, clearing or linking through a cross-plan field', () => {
    for (const step of [
      { kind: 'set_field', field: WORK_ITEMS.id, value: { text: 'x' } },
      { kind: 'clear_field', field: WORK_ITEMS.id },
      { kind: 'link_card', field: WORK_ITEMS.id, to: { trigger: true } },
      { kind: 'create_card', type: 'task', title: 'x', linkField: WORK_ITEMS.id },
    ]) {
      expect(ruleSetsFields(rule(step))).toBe(true);
      expect(setFieldRefusal(rule(step), TYPES)?.message).toBe(crossPlanRuleRefusal('Work Items'));
    }
    expect(
      setFieldRefusal(rule({ kind: 'link_card', field: LOCAL.id, to: { trigger: true } }), TYPES),
    ).toBeNull();
    // Branches too.
    expect(
      setFieldRefusal(
        rule({
          kind: 'if',
          when: [],
          then: [{ kind: 'clear_field', field: WORK_ITEMS.id }],
          else: [],
        }),
        TYPES,
      )?.path,
    ).toBe('steps.0.then.0.field');
    expect(
      setFieldRefusal(
        rule({
          kind: 'if',
          when: [],
          then: [{ kind: 'clear_field', field: LOCAL.id }],
          else: [{ kind: 'link_card', field: WORK_ITEMS.id, to: { trigger: true } }],
        }),
        TYPES,
      )?.path,
    ).toBe('steps.0.else.0.field');
    // And each linked card a For Each runs over.
    expect(
      setFieldRefusal(
        rule({
          kind: 'for',
          related: 'children',
          conditions: [],
          then: [{ kind: 'clear_field', field: WORK_ITEMS.id }],
        }),
        TYPES,
      )?.path,
    ).toBe('steps.0.then.0.field');
  });
});
