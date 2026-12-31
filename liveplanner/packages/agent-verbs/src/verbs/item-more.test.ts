import { describe, expect, it } from 'vitest';
import { ITEM_TYPES, type Item } from '@liveplanner/items';
import { contextOf, DOC_A, fakeApi, library, tabsOfA } from '../testing/fake-api';
import { fieldsFromPairs, itemAdd, itemApply, itemSet, sentFromOf } from './item';

// What the item verbs take beyond one field a flag (docs/specs/015-api/cli.md "Commands"): a card sent from another
// app, the cards following a moved one, fields as JSON, and several of change_items' changes from a file.
const by = { id: 'p', name: 'Priya', color: '#7c3aed' };
const card = (key: number, id: string, fields: Item['fields']): Item => ({
  id,
  type: 'task',
  key,
  rank: 'i',
  fields,
  rev: 1,
  createdAt: 0,
  updatedAt: 0,
  createdBy: by,
  updatedBy: by,
});
const path = `/projects/${DOC_A}/items`;
const STATUSES = [
  { status: 'todo', name: 'To Do' },
  { status: 'done', name: 'Done' },
];
const PLAN = {
  boards: [
    {
      tabId: 't1',
      tabName: 'Board',
      elementId: 'b1',
      title: 'Sprint',
      kind: 'board',
      types: null,
      columns: STATUSES,
    },
  ],
  statuses: STATUSES,
  types: ITEM_TYPES,
};

function api(file = '') {
  const seen: { method: string; body: unknown }[] = [];
  const echo = async (request: Request) => {
    const text = await request.text();
    seen.push({ method: request.method, body: text ? JSON.parse(text) : undefined });
    if ((JSON.parse(text) as { fields?: { title?: string } }).fields?.title === 'Refused')
      return Response.json({ error: 'forbidden' }, { status: 403 });
    return Response.json({ item: card(3, 'itemccc333', { title: 'New', status: 'todo' }), rev: 9 });
  };
  const fake = fakeApi({
    ...library,
    ...tabsOfA,
    [path]: (r: Request) =>
      r.method === 'GET'
        ? Response.json({
            items: [card(1, 'itemaaa111', { title: 'Docs', status: 'todo' })],
            rev: 4,
          })
        : echo(r),
    [`${path}/itemaaa111`]: echo,
    [`${path}/itemaaa111/move`]: echo,
    [`/projects/${DOC_A}/plan`]: PLAN,
  });
  return { ctx: contextOf(fake, [], [], { readInput: async () => file }), seen };
}

describe('item add --sent-from', () => {
  it('sends where the card came from, its words the title unless given', async () => {
    const { ctx, seen } = api();
    await itemAdd.run!(
      ctx,
      itemAdd.input.parse({
        project: DOC_A,
        title: 'Fix the header',
        sentFrom: 'livediagram:9b2e:tab-1:el:4',
        connectTabs: true,
      }),
    );
    expect(seen[0]!.body).toMatchObject({
      sentFrom: {
        app: 'livediagram',
        itemId: '9b2e',
        tabId: 'tab-1',
        elementId: 'el:4',
        text: 'Fix the header',
        connectTabs: true,
      },
    });
    expect(sentFromOf({ sentFrom: 'liveknowledge:k1', sentText: 'The words' })).toEqual({
      app: 'liveknowledge',
      itemId: 'k1',
      text: 'The words',
    });
    expect(sentFromOf({ sentFrom: 'livedocuments:d1' })).toMatchObject({ text: '' });
    expect(sentFromOf({ sentFrom: 'livesites:s1' })).toMatchObject({ app: 'livesites' });
    expect(sentFromOf({})).toBeUndefined();
  });

  it('refuses its words without it, and a place it cannot read', () => {
    expect(() => sentFromOf({ sentText: 'x' })).toThrow(
      '--sent-text and --connect-tabs go with --sent-from',
    );
    expect(() => sentFromOf({ connectTabs: false })).toThrow('go with --sent-from');
    expect(() => sentFromOf({ sentFrom: 'paint:1' })).toThrow(/^--sent-from "paint:1": app /);
    expect(() => sentFromOf({ sentFrom: 'livediagram' })).toThrow(/itemId/);
  });
});

describe('item set --move-following', () => {
  it('moves the cards following a re-dated one along with it', async () => {
    const { ctx, seen } = api();
    const out = await itemSet.run!(
      ctx,
      itemSet.input.parse({
        project: DOC_A,
        item: '#1',
        fields: ['due=2026-03-10'],
        moveFollowing: true,
      }),
    );
    expect(seen[0]!.body).toEqual({ set: { due: '2026-03-10' } });
    expect(out.text).toContain('T-3');
  });
});

describe('fields as JSON', () => {
  it('reads a JSON list, object or null as that, and anything else as before', () => {
    expect(
      fieldsFromPairs([
        'checklist=[{"text":"a","done":false}]',
        'Owners=["Sam","Ana"]',
        'attachments={"remove":["img1"]}',
        'due=null',
        'description=[the spec](https://example.com) first',
        'labels=a, b',
        'estimate=3',
      ]),
    ).toEqual({
      checklist: [{ text: 'a', done: false }],
      Owners: ['Sam', 'Ana'],
      attachments: { remove: ['img1'] },
      due: null,
      description: '[the spec](https://example.com) first',
      labels: ['a', 'b'],
      estimate: 3,
    });
  });
});

describe('item apply', () => {
  it('applies the file’s changes in order, one line each, and the cards’ numbers when quiet', async () => {
    const { ctx, seen } = api(
      JSON.stringify([
        { op: 'add', title: 'New' },
        { op: 'move', item: '#1', status: 'Done' },
      ]),
    );
    const out = await itemApply.run!(ctx, { project: DOC_A, file: 'changes.json' });
    expect(seen.map((s) => s.method)).toEqual(['POST', 'POST']);
    expect(itemApply.text!(out)).toHaveLength(2);
    expect(itemApply.quiet!(out)).toEqual(['T-3']);
  });

  it('says which changes landed before a refused one', async () => {
    const { ctx } = api(
      JSON.stringify([
        { op: 'set', item: '#1', fields: { priority: 'high' } },
        { op: 'add', title: 'Refused' },
      ]),
    );
    const refusal = await itemApply.run!(ctx, { project: DOC_A, file: '-' }).catch(
      (e: unknown) => e,
    );
    expect(refusal).toMatchObject({
      status: 400,
      lines: ['applied before it:', expect.stringMatching(/^ {2}~ /)],
    });
    const first = api(JSON.stringify([{ op: 'add', title: 'Refused' }]));
    expect(
      await itemApply.run!(first.ctx, { project: DOC_A, file: '-' }).catch((e: unknown) => e),
    ).toMatchObject({ lines: [] });
  });

  it('refuses a file that is not a list of changes, saying where', async () => {
    const run = (text: string) =>
      itemApply.run!(api(text).ctx, { project: DOC_A, file: 'x.json' }).catch((e: unknown) => e);
    expect(await run('nope')).toMatchObject({
      code: 'usage',
      message: expect.stringMatching(/^the file is not a list of item changes: \w/),
    });
    expect(await run('[{"op":"add","column":"Done","title":"x"}]')).toMatchObject({
      message: expect.stringContaining('0: '),
    });
  });
});
