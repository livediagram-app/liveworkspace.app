import { describe, expect, it } from 'vitest';
import { autoSlots, resolveSlots, slotChoices } from './cards-slots';
import { cardsOf, cardsOutlineOf, cardPictureIdsOf } from './cards';
import { MENU_ITEMS, fixtureCards } from './fixtures-more';
import { connectedReader, type ReaderDeps } from './reader';
import { ReadFailure } from './types';

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

const src = (over: Record<string, unknown> = {}) =>
  ({ kind: 'cards', itemId: 'plan_menu', ...over }) as Parameters<typeof fixtureCards>[0];

describe('cards from a plan', () => {
  it('reads every card but archived ones, in board order, its values written for the site', () => {
    const c = fixtureCards(src(), 'Spring Menu');
    expect(c.cards.map((x) => x.id)).not.toContain('dish_12');
    expect(c.cards.map((x) => x.status)).toEqual([
      'starters',
      'starters',
      'starters',
      'mains',
      'mains',
      'mains',
      'desserts',
      'desserts',
      'drinks',
      'drinks',
      'soldout',
    ]);
    const crab = c.cards.find((x) => x.id === 'dish_2')!;
    expect(crab.values['f-price']).toBe('£9.50');
    expect(crab.values['f-dietary']).toEqual(['Dairy Free']);
    expect(crab.values.status).toBe('Starters');
    expect(crab.values['f-stock']).toMatch(/^\d+$/);
    const soup = c.cards.find((x) => x.id === 'dish_3')!;
    expect(soup.values['f-picture']).toBe('/api/images/fx_buns?p=plan_menu');
    expect(c.cards.find((x) => x.id === 'dish_11')!.done).toBe(true);
    expect(c.columns.at(-1)).toEqual({ status: 'soldout', name: 'Sold Out', done: true });
  });

  it('never reads people, whatever field holds them', () => {
    const c = fixtureCards(src(), 'Spring Menu');
    const ids = c.fields.map((f) => f.id);
    expect(ids).not.toContain('f-chef');
    expect(ids).not.toContain('assignee');
    expect(JSON.stringify(c)).not.toContain('Ada Moss');
    expect(JSON.stringify(c)).not.toContain('Sam Okafor');
  });

  it('narrows by board, column, type and done', () => {
    expect(fixtureCards(src({ column: 'mains' }), '').cards).toHaveLength(3);
    expect(fixtureCards(src({ hideDone: true }), '').cards.some((x) => x.done)).toBe(false);
    expect(fixtureCards(src({ type: 'bug' }), '').cards).toHaveLength(0);
    expect(fixtureCards(src({ board: 'menu_board' }), '').cards).toHaveLength(11);
    expect(() => fixtureCards(src({ board: 'gone' }), '')).toThrow(ReadFailure);
  });

  it('bounds a read at 100 cards', () => {
    const many = Array.from({ length: 140 }, (_, i) => ({
      id: `c${i}`,
      type: 't',
      rank: `r${String(i).padStart(3, '0')}`,
      fields: { title: `Card ${i}`, status: 'todo' },
    }));
    const c = cardsOf({ statuses: [{ status: 'todo', name: 'To Do' }] }, many, src(), '');
    expect(c.cards).toHaveLength(100);
    expect(c.cards[0]!.values.title).toBe('Card 0');
  });

  it('cuts a long text at 400 characters and keeps the version stable', () => {
    const long = 'a'.repeat(900);
    const plan = { statuses: [{ status: 's', name: 'S' }] };
    const one = cardsOf(
      plan,
      [{ id: 'x', type: 't', fields: { title: 'X', description: long, status: 's' } }],
      src(),
      '',
    );
    expect((one.cards[0]!.values.description as string).length).toBe(400);
    const again = cardsOf(
      plan,
      [{ id: 'x', type: 't', fields: { title: 'X', description: long, status: 's' } }],
      src(),
      '',
    );
    expect(again.version).toBe(one.version);
  });

  it('outlines the boards, types and fields; lists the pictures the cards show', () => {
    const outline = cardsOutlineOf({
      boards: [
        {
          elementId: 'b1',
          title: 'Menu',
          kind: 'board',
          types: null,
          columns: [{ status: 'a', name: 'A' }],
        },
        { elementId: 'b2', title: 'Old', kind: 'archive', columns: [] },
      ],
      types: [
        {
          id: 't',
          label: 'Thing',
          fields: ['title'],
          custom: [{ id: 'f-e', label: 'Email', kind: 'email' }],
        },
      ],
    });
    expect(outline.boards.map((b) => b.id)).toEqual(['b1']);
    expect(outline.fields.map((f) => f.id)).not.toContain('f-e');
    expect(
      cardPictureIdsOf(
        { types: [{ id: 'dish', custom: [{ id: 'f-picture', kind: 'image' }] }] },
        MENU_ITEMS,
      ).sort(),
    ).toEqual(['fx_buns', 'fx_oven_door', 'fx_oven_loaves', 'fx_rye']);
  });
});

describe('slot rules', () => {
  const fields = fixtureCards(src(), '').fields;
  it('picks each slot automatically by field kind, each field once', () => {
    expect(autoSlots(fields)).toEqual({
      title: 'title',
      body: 'description',
      price: 'f-price',
      picture: 'f-picture',
      badge: 'f-dietary',
      date: 'due',
      subtitle: 'f-stock',
    });
  });
  it('keeps a chosen field that fits, None as empty, and falls back to Automatic', () => {
    const r = resolveSlots(fields, { badge: '', price: 'title', subtitle: 'gone' });
    expect(r.badge).toBe('');
    expect(r.price).toBe('f-price');
    expect(r.subtitle).toBe('f-stock');
    expect(slotChoices('price', fields).map((f) => f.id)).toEqual(
      ['estimate', 'f-price', 'f-stock'].filter((id) => fields.some((f) => f.id === id)),
    );
  });
});

describe('the reader asks liveplanner with the grant', () => {
  it('reads the plan and its items with X-Index-Grant', async () => {
    const seen: { path: string; grant: string | null }[] = [];
    const deps: ReaderDeps = {
      index: async () => json({ grant: 'g1', expiresAt: 4_000_000_000 }),
      app: async (_app, path, init) => {
        seen.push({ path, grant: new Headers(init?.headers).get('X-Index-Grant') });
        if (path.endsWith('/plan'))
          return json({ statuses: [{ status: 's', name: 'S' }], types: [] });
        return json({ items: [{ id: 'i', type: 't', fields: { title: 'One', status: 's' } }] });
      },
    };
    const c = await connectedReader(deps).read({ kind: 'cards', itemId: 'p1', name: 'P' });
    expect(c.kind === 'cards' && c.cards[0]!.values.title).toBe('One');
    expect(seen.map((s) => s.path).sort()).toEqual([
      '/api/projects/p1/items',
      '/api/projects/p1/plan',
    ]);
    expect(seen.every((s) => s.grant === 'g1')).toBe(true);
  });
});
