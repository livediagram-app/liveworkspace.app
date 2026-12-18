import { describe, expect, it } from 'vitest';
import { ITEM_TYPES, LINK_PLAN_OTHER_SPACE, type Item, type ItemTypeDef } from '@liveplanner/items';
import type { CardBrief } from '@liveplanner/api-schema';
import { fakeApi } from '../testing/fake-api';
import { changeCardTypes } from './card-types';
import { applyItemChanges } from './item-changes';
import { planListing } from './plan-listing';
import { readPlanState } from './plan-state';
import { crossPlanNaming, crossPlanText, withCrossPlanTypeIds } from './cross-plan-reads';

// docs/specs/026-plan/item-types.md "Card fields across plans" "Agents": list_items reads another plan's cards with
// the token's own access (live column, done, a placeholder when it can't open the plan), counts them as blockers,
// and change_items and change_card_types name them as people do.
const P = 'feedback';
const W = 'tracker';
const TASK = ITEM_TYPES.find((t) => t.id === 'task')!;
const FIXES = {
  id: 'f-fixes',
  label: 'Work Items',
  kind: 'card' as const,
  linkType: 'work-item',
  linkPlan: W,
  multiple: true,
  blocks: true,
};
const types: ItemTypeDef[] = [
  { ...TASK, fields: [...TASK.fields, FIXES.id], custom: [...(TASK.custom ?? []), FIXES] },
];
const brief = (
  id: string,
  key: number,
  title: string,
  column: string,
  done = false,
): CardBrief => ({
  id,
  key,
  ref: `WI-${key}`,
  title,
  type: 'work-item',
  column,
  done,
});
const W_CARDS = [
  brief('w1', 1908, 'Fix login', 'Done', true),
  brief('w2', 1909, 'Ship it', 'Doing'),
];
const W_TYPES = [{ id: 'work-item', label: 'Work Item', glyph: 'square', color: '#000' }];
const card = (fields: Item['fields']): Item =>
  ({
    id: 'c1',
    key: 4,
    type: 'task',
    fields: { title: 'F-4', status: 'todo', ...fields },
  }) as unknown as Item;

// `refuse`: the api's refusal of every write (its code and words), as the api answers one.
function plan(
  items: Item[],
  opts: { open?: boolean; refuse?: { error: string; message: string } } = {},
) {
  const open = opts.open ?? true;
  const refused = () => Response.json(opts.refuse, { status: 403 });
  const calls: string[] = [];
  const posted: unknown[] = [];
  const briefs = (r: Request) => {
    calls.push(new URL(r.url).search);
    if (!open) return Response.json({ error: 'forbidden' }, { status: 403 });
    const q = new URL(r.url).searchParams;
    const ids = q.get('ids')?.split(',');
    const text = (q.get('q') ?? '').toLowerCase();
    const cards = ids
      ? W_CARDS.filter((c) => ids.includes(c.id))
      : W_CARDS.filter(
          (c) => text && (c.ref.toLowerCase() === text || c.title.toLowerCase().includes(text)),
        );
    return Response.json({
      plan: { id: W, name: 'Work Tracker' },
      types: W_TYPES,
      cards,
      missing: ids?.filter((id) => !cards.some((c) => c.id === id)) ?? [],
    });
  };
  const api = fakeApi({
    [`/projects/${P}/items`]: async (r: Request) => {
      if (r.method === 'POST') {
        if (opts.refuse) return refused();
        const body = (await r.json()) as { type: string; fields: Item['fields'] };
        posted.push(body);
        return Response.json({ item: { id: 'n1', key: 5, type: body.type, fields: body.fields } });
      }
      return Response.json({ items, rev: 1 });
    },
    [`/projects/${P}/plan`]: () =>
      Response.json({
        boards: [],
        statuses: [{ status: 'todo', name: 'To Do' }],
        types,
        itemTypesRev: 1,
      }),
    [`/projects/${P}/item-types`]: async (r: Request) => {
      if (opts.refuse) return refused();
      posted.push(await r.json());
      return Response.json({ itemTypes: null });
    },
    [`/projects/${W}/card-briefs`]: briefs,
    [`/projects/${W}/plan`]: () =>
      open
        ? Response.json({
            boards: [],
            statuses: [],
            types: [{ ...TASK, id: 'work-item', label: 'Work Item' }],
            itemTypesRev: 1,
          })
        : Response.json({ error: 'forbidden' }, { status: 403 }),
  });
  return { api, calls, posted };
}

describe('list_items across plans', () => {
  it('reads linked cards live, with their plan, and counts an open one as a blocker', async () => {
    const { api, calls } = plan([card({ [FIXES.id]: ['w1', 'w2', 'gone'] })]);
    const state = await readPlanState(api, P);
    const listing = planListing(state);
    const [item] = listing.items;
    expect(item!.fields['Work Items']).toBe(
      'WI-1908 Fix login (Done) in Work Tracker, WI-1909 Ship it (Doing) in Work Tracker, Missing card',
    );
    expect(item!.blocked).toBe(1);
    const field = listing.types[0]!.custom.find((f) => f.id === FIXES.id)!;
    expect(field).toMatchObject({
      linkPlan: W,
      linkPlanName: 'Work Tracker',
      linkTypes: ['Work Item'],
    });
    // One batched read of the linked ids, and one of the plan's name and types.
    expect(calls.sort()).toEqual(['?ids=w1,w2,gone', '?q=&types=work-item']);
  });

  it('shows a placeholder, never a title, when the token can’t open the plan', async () => {
    const { api } = plan([card({ [FIXES.id]: ['w1'] })], { open: false });
    const listing = planListing(await readPlanState(api, P));
    expect(listing.items[0]!.fields['Work Items']).toBe("a card in a plan you can't open");
    expect(listing.items[0]!.blocked).toBeUndefined();
    expect(listing.types[0]!.custom.find((f) => f.id === FIXES.id)).toMatchObject({
      linkPlanName: '',
    });
  });

  it('asks nothing when no type holds a cross-plan field', async () => {
    const { api, calls } = plan([]);
    const state = await readPlanState(api, P);
    expect(state.crossPlan).toBeDefined();
    const bare = fakeApi({
      [`/projects/${P}/items`]: () => Response.json({ items: [], rev: 1 }),
      [`/projects/${P}/plan`]: () =>
        Response.json({ boards: [], statuses: [], types: ITEM_TYPES, itemTypesRev: 1 }),
    });
    expect((await readPlanState(bare, P)).crossPlan).toBeUndefined();
    expect(calls).toEqual(['?q=&types=work-item']);
  });
});

describe('change_items across plans', () => {
  it('takes another plan’s cards by ref or title', async () => {
    const { api, posted } = plan([]);
    const state = await readPlanState(api, P);
    const out = await applyItemChanges(
      api,
      P,
      [{ op: 'add', title: 'F-5', type: 'task', fields: { 'Work Items': ['WI-1908', 'ship it'] } }],
      state,
    );
    expect(out.refusal).toBeUndefined();
    expect((posted[0] as { fields: Record<string, unknown> }).fields[FIXES.id]).toEqual([
      'w1',
      'w2',
    ]);
  });

  it('refuses a card it can’t find there, by name', async () => {
    const { api } = plan([], { open: false });
    const state = await readPlanState(api, P);
    const out = await applyItemChanges(
      api,
      P,
      [{ op: 'add', title: 'F-5', type: 'task', fields: { 'Work Items': 'WI-1908' } }],
      state,
    );
    expect(out.refusal?.message).toMatch(/"WI-1908" is no card in the plan Work Items links to/);
  });
});

describe('change_card_types across plans', () => {
  it('names the other plan’s card types and saves their ids', async () => {
    const { api, posted } = plan([]);
    const out = await changeCardTypes(api, P, [
      {
        op: 'set',
        type: 'Task',
        addCustom: [{ name: 'Linked', kind: 'card', linkPlan: W, linkTypes: ['Work Item'] }],
      },
    ]);
    expect(out.refusal).toBeUndefined();
    const saved = posted[0] as { itemTypes: { types: ItemTypeDef[] } };
    const linked = saved.itemTypes.types[0]!.custom!.find((f) => f.label === 'Linked')!;
    expect(linked).toMatchObject({ linkPlan: W, linkType: 'work-item' });
  });

  it('refuses a plan the token can’t open', async () => {
    const { api } = plan([], { open: false });
    const out = await changeCardTypes(api, P, [
      {
        op: 'set',
        type: 'Task',
        addCustom: [{ name: 'Linked', kind: 'card', linkPlan: W, linkTypes: ['Work Item'] }],
      },
    ]);
    expect(out.refusal?.message).toBe(`You can't open plan ${W}, so a field can't link to it.`);
  });

  it('refuses a plan in another space with the api’s reason', async () => {
    const { api } = plan([], {
      refuse: { error: 'link_plan_other_space', message: LINK_PLAN_OTHER_SPACE },
    });
    const out = await changeCardTypes(api, P, [
      {
        op: 'set',
        type: 'Task',
        addCustom: [{ name: 'Linked', kind: 'card', linkPlan: W, linkTypes: ['Work Item'] }],
      },
    ]);
    expect(out.refusal?.code).toBe('link_plan_other_space');
    expect(out.refusal?.message).toMatch(
      /^The api refused it: that plan is in another space: a field can link only to plans in this plan's space/,
    );
  });
});

describe('the api’s cross-plan refusals, as an agent reads them', () => {
  it('says what went wrong, never "you may view this plan but not change it"', async () => {
    for (const [error, words] of [
      ['link_plan_unreadable', /you can't open that plan/],
      ['link_card_missing', /names a card that the other plan does not hold/],
      ['link_plan_other_space', /that plan is in another space/],
    ] as const) {
      const { api } = plan([], { refuse: { error, message: '' } });
      const state = await readPlanState(api, P);
      const out = await applyItemChanges(
        api,
        P,
        [{ op: 'add', title: 'F-5', type: 'task', fields: { 'Work Items': ['WI-1908'] } }],
        state,
      );
      expect(out.refusal?.message).toMatch(words);
      expect(out.refusal?.message).not.toMatch(/may view this plan/);
    }
  });
});

describe('a cross-plan card read and named, edge by edge', () => {
  it('reads a card in the Trash, archived, or in no column, and a plan with no name', () => {
    const cards = new Map([
      ['t', { ...brief('t', 1, 'Old', 'Done'), trashed: true }],
      ['a', { ...brief('a', 2, 'Shelved', 'Done'), archived: true }],
      ['n', brief('n', 3, 'Loose', '')],
    ]);
    const reads = new Map([[W, { readable: true, name: '', types: W_TYPES, cards }]]);
    expect(crossPlanText(reads, W, 't')).toBe('WI-1 Old (In the Trash)');
    expect(crossPlanText(reads, W, 'a')).toBe('WI-2 Shelved (Archived)');
    expect(crossPlanText(reads, W, 'n')).toBe('WI-3 Loose');
  });

  it('lists a one-card field as its one card, or nothing when it holds none', async () => {
    const ONE = { ...FIXES, id: 'f-one', label: 'Fix', multiple: false };
    const oneTypes: ItemTypeDef[] = [
      { ...TASK, fields: [...TASK.fields, ONE.id], custom: [...(TASK.custom ?? []), ONE] },
    ];
    const items = [card({ [ONE.id]: ['w2'] }), { ...card({ [ONE.id]: [] }), id: 'c2', key: 5 }];
    const read = await readPlanState(
      fakeApi({
        [`/projects/${P}/items`]: () => Response.json({ items, rev: 1 }),
        [`/projects/${P}/plan`]: () =>
          Response.json({ boards: [], statuses: [], types: oneTypes, itemTypesRev: 1 }),
        [`/projects/${W}/card-briefs`]: () =>
          Response.json({ plan: { id: W, name: 'Work Tracker' }, types: W_TYPES, cards: W_CARDS }),
      }),
      P,
    );
    expect(planListing(read).items.map((i) => i.fields['Fix'])).toEqual([
      'WI-1909 Ship it (Doing) in Work Tracker',
      null,
    ]);
  });

  it('names a card by its number, its exact title, or the one card a search finds', async () => {
    const found: Record<string, CardBrief[]> = {
      '#1909': W_CARDS,
      'fix login': W_CARDS,
      ship: [W_CARDS[1]!],
      i: W_CARDS,
    };
    const api = fakeApi({
      [`/projects/${W}/card-briefs`]: (r: Request) => {
        const q = (new URL(r.url).searchParams.get('q') ?? '').toLowerCase();
        if (q === 'boom') return Response.json({ error: 'gone' }, { status: 404 });
        return Response.json({
          plan: { id: W, name: 'Work Tracker' },
          types: W_TYPES,
          cards: found[q] ?? [],
        });
      },
    });
    const naming = await crossPlanNaming(
      api,
      [
        {},
        { fields: { 'work items': ['#1909', 'Fix login'], other: 'x' } },
        { fields: { [FIXES.id]: 'ship, i, boom' } },
        { fields: { [FIXES.id]: 7 } },
      ],
      types,
    );
    expect([...naming!.get(W)!]).toEqual([
      ['#1909', 'w2'],
      ['fix login', 'w1'],
      ['ship', 'w2'],
    ]);
  });
});

describe('change_card_types naming another plan’s types, edge by edge', () => {
  const tracker = (r: string[]) =>
    fakeApi({
      [`/projects/${W}/plan`]: () => {
        r.push(W);
        return Response.json({
          boards: [],
          statuses: [],
          types: [{ ...TASK, id: 'work-item', label: 'Work Item' }],
          itemTypesRev: 1,
        });
      },
    });
  const bare: ItemTypeDef[] = [{ ...TASK, custom: undefined }, ...types];

  it('reads each plan once, takes a lone linkType, and resolves an edit’s plan', async () => {
    const reads: string[] = [];
    const out = await withCrossPlanTypeIds(
      tracker(reads),
      [
        { type: 'Task', custom: [{ linkPlan: ` ${W} `, linkType: 'Work Item' }, { label: 'x' }] },
        {
          type: 'Task',
          addCustom: [{ linkPlan: W, linkTypes: ['work item'] }],
          editCustom: [
            { field: FIXES.id, linkTypes: ['Work Item'] },
            { field: 'Work Items', linkTypes: ['Work Item'] },
            { field: 'Work Items', linkPlan: 'this', linkTypes: ['Work Item'] },
            { field: 'Work Items', linkPlan: ` ${W}`, linkTypes: ['Work Item'] },
            { field: 'Work Items' },
            { field: 'Nothing', linkTypes: ['Work Item'] },
          ],
        },
      ],
      bare,
    );
    expect(reads).toEqual([W]);
    expect(out).toEqual({
      ok: true,
      changes: [
        {
          type: 'Task',
          custom: [{ linkPlan: W, linkTypes: ['work-item'] }, { label: 'x' }],
        },
        {
          type: 'Task',
          addCustom: [{ linkPlan: W, linkTypes: ['work-item'] }],
          editCustom: [
            { field: FIXES.id, linkTypes: ['work-item'] },
            { field: 'Work Items', linkTypes: ['work-item'] },
            { field: 'Work Items', linkPlan: 'this', linkTypes: ['Work Item'] },
            { field: 'Work Items', linkPlan: ` ${W}`, linkTypes: ['work-item'] },
            { field: 'Work Items' },
            { field: 'Nothing', linkTypes: ['Work Item'] },
          ],
        },
      ],
    });
  });

  it('refuses a type that plan has not, and says what else went wrong', async () => {
    const api = tracker([]);
    expect(
      await withCrossPlanTypeIds(api, [{ custom: [{ linkPlan: W, linkTypes: ['Epic'] }] }], types),
    ).toEqual({ ok: false, message: 'That plan has no card type "Epic".' });
    // A reason that is no Error (a caught one passed on unchanged) reads as its words.
    const reason: unknown = 'unreadable';
    const odd = {
      get custom(): never {
        throw reason;
      },
    };
    expect(await withCrossPlanTypeIds(api, [odd], types)).toEqual({
      ok: false,
      message: 'unreadable',
    });
  });
});
