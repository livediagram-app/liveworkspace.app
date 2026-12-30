import { describe, expect, it } from 'vitest';
import {
  autoSlots,
  pinnedSlots,
  resolveSlots,
  slotChoices,
  slotsForShow,
  type SlotField,
} from './cards-slots';
import { cardsOf, cardsOutlineOf, cardPictureIdsOf } from './cards';
import { MENU_ITEMS, fixtureCards, fixtureCardsOutline } from './fixtures-more';
import { connectedReader, type ReaderDeps } from './reader';
import { ReadFailure } from './types';
import { contentVersion } from './version';

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

const src = (over: Record<string, unknown> = {}) =>
  ({ kind: 'cards', itemId: 'plan_menu', ...over }) as Parameters<typeof fixtureCards>[0];

describe('cards from a plan', () => {
  it('reads every card but archived ones, in board order, its values written for the site', () => {
    const slots = { badge: 'f-dietary', subtitle: 'f-stock', date: 'status' };
    const c = fixtureCards(src({ show: 'board', slots }), 'Spring Menu');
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
    expect(crab.values['f-dietary']).toEqual(['Dairy Free']);
    const menu = fixtureCards(src({ show: 'menu', slots: { badge: 'status' } }), '');
    const dish = menu.cards.find((x) => x.id === 'dish_2')!;
    expect(dish.values['f-price']).toBe('£9.50');
    expect(dish.values.status).toBe('Starters');
    const soup = c.cards.find((x) => x.id === 'dish_3')!;
    expect(soup.values['f-picture']).toBe('/api/images/fx_buns?p=plan_menu');
    expect(c.columns.at(-1)).toEqual({ status: 'soldout', name: 'Sold Out' });
    const ticks = fixtureCards(src({ show: 'checklist' }), '');
    expect(ticks.cards.find((x) => x.id === 'dish_11')!.done).toBe(true);
    expect(ticks.columns.at(-1)).toEqual({ status: 'soldout', name: 'Sold Out', done: true });
  });

  it('never reads people, whatever field holds them', () => {
    const c = fixtureCards(src(), 'Spring Menu');
    const ids = [...c.fields, ...fixtureCardsOutline().fields].map((f) => f.id);
    expect(ids).not.toContain('f-chef');
    expect(ids).not.toContain('assignee');
    expect(JSON.stringify(c)).not.toContain('Ada Moss');
    expect(JSON.stringify(c)).not.toContain('Sam Okafor');
  });

  it('holds only the fields its slots draw, and no grouping a Show does not draw', () => {
    const slots = { title: 'title', price: 'f-price', badge: '', body: '', link: '' };
    const c = fixtureCards(src({ show: 'menu', slots }), 'Spring Menu');
    expect(c.fields.map((f) => f.id)).toEqual(['title', 'f-price']);
    for (const card of c.cards)
      for (const id of Object.keys(card.values)) expect(['title', 'f-price']).toContain(id);
    const text = JSON.stringify(c);
    for (const secret of ['Lemon', 'Dairy Free', '/api/images/', 'f-stock', 'Ada Moss'])
      expect(text).not.toContain(secret);
    const grid = fixtureCards(
      src({ slots: { ...slots, subtitle: '', picture: '', date: '' } }),
      '',
    );
    expect(grid.columns).toEqual([]);
    expect(JSON.stringify(grid)).not.toContain('starters');
  });

  it('draws nothing where a chosen field was deleted, says which, and never picks another', () => {
    const c = fixtureCards(src({ show: 'menu', slots: { price: 'f-gone', body: 'f-price' } }), '');
    expect(c.missing).toEqual(['price', 'body']);
    expect(c.slots).toMatchObject({ price: '', body: '', title: 'title' });
    expect(JSON.stringify(c)).not.toContain('£');
  });

  it('keeps the choice when its field is renamed, as it is held by id', () => {
    const plan = (label: string) => ({
      types: [{ id: 't', custom: [{ id: 'f1', label, kind: 'currency' }] }],
      statuses: [{ status: 's', name: 'S' }],
    });
    const items = [{ id: 'x', type: 't', fields: { title: 'X', f1: 4, status: 's' } }];
    const read = (label: string) =>
      cardsOf(plan(label), items, src({ show: 'menu', slots: { price: 'f1' } }), '');
    expect(read('Price').cards[0]!.values.f1).toBeTruthy();
    expect(read('How Much').cards).toEqual(read('Price').cards);
    expect(read('How Much').missing).toBeUndefined();
  });

  it('orders and counts before anything is sent, and says how many there were', () => {
    const titles = (over: Record<string, unknown>) =>
      fixtureCards(src(over), '').cards.map((x) => x.values.title as string);
    const az = titles({ sort: 'title' });
    expect(az).toEqual([...az].sort((a, b) => a.localeCompare(b)));
    const few = fixtureCards(src({ count: 2 }), '');
    expect(few.cards).toHaveLength(2);
    expect(few.total).toBe(11);
    // How many matched is never drawn, so a different total is no change to publish.
    expect(contentVersion({ ...few, total: 99 })).toBe(few.version);
  });

  it('sorts by date, newest and last changed, those with no date last', () => {
    const plan = {
      statuses: [{ status: 's', name: 'S' }],
      types: [{ id: 't', custom: [{ id: 'when', label: 'When', kind: 'date' }] }],
    };
    const item = (id: string, when: string, createdAt: number, updatedAt: number) => ({
      id,
      type: 't',
      createdAt,
      updatedAt,
      fields: { title: id, when, status: 's' },
    });
    const items = [
      item('a', '', 1, 9),
      item('b', '2027-03-02', 3, 1),
      item('c', '2027-01-02', 2, 5),
    ];
    const order = (sort: string) =>
      cardsOf(plan, items, src({ sort, slots: { date: 'when' } }), '').cards.map((c) => c.id);
    expect(order('date')).toEqual(['c', 'b', 'a']);
    expect(order('newest')).toEqual(['b', 'c', 'a']);
    expect(order('changed')).toEqual(['a', 'c', 'b']);
  });

  it('makes a team and an events list from cards, holding no person and no other field', () => {
    const plan = {
      statuses: [{ status: 's', name: 'S' }],
      types: [
        {
          id: 't',
          custom: [
            { id: 'role', label: 'Role', kind: 'text' },
            { id: 'photo', label: 'Photo', kind: 'image' },
            { id: 'when', label: 'Date', kind: 'date' },
            { id: 'book', label: 'Book', kind: 'link' },
            { id: 'boss', label: 'Manager', kind: 'person' },
            { id: 'pay', label: 'Pay', kind: 'text' },
          ],
        },
      ],
    };
    const fields = {
      title: 'Ada',
      role: 'Head Baker',
      photo: 'img_ada',
      when: '2027-03-20',
      book: 'https://tickets.example.com/supper',
      boss: { id: 'user_9', name: 'Grace' },
      pay: 'Band Seven',
      status: 's',
    };
    const items = [
      { id: 'x', type: 't', fields },
      { id: 'y', type: 't', fields: { ...fields, title: 'Bo', book: 'javascript:alert(1)' } },
    ];
    const read = (show: string, slots: Record<string, string>) => {
      const c = cardsOf(plan, items, src({ show, slots }), '');
      for (const secret of ['Band Seven', 'user_9', 'Grace', 'Manager', 'Pay'])
        expect(JSON.stringify(c)).not.toContain(secret);
      return c.cards.map((x) => x.values);
    };
    const off = { price: '', badge: '', body: '', date: '', link: '' };
    const team = read('grid', { ...off, title: 'title', subtitle: 'role', picture: 'photo' });
    expect(team[0]).toMatchObject({ title: 'Ada', role: 'Head Baker' });
    expect(team[0]!.photo).toContain('/api/images/img_ada');
    const events = read('agenda', {
      ...off,
      title: 'title',
      subtitle: '',
      date: 'when',
      link: 'book',
    });
    expect(events[0]).toEqual({
      title: 'Ada',
      when: '2027-03-20',
      book: 'https://tickets.example.com/supper',
    });
    expect(events[1]).not.toHaveProperty('book');
  });

  it('narrows by board, column, type and done', () => {
    expect(fixtureCards(src({ column: 'mains' }), '').cards).toHaveLength(3);
    expect(
      fixtureCards(src({ show: 'checklist', hideDone: true }), '').cards.some((x) => x.done),
    ).toBe(false);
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
    expect(c.total).toBe(140);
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
  const fields = fixtureCardsOutline().fields;
  it('picks each slot automatically by field kind, each field once', () => {
    expect(autoSlots(fields)).toEqual({
      title: 'title',
      body: 'description',
      price: 'f-price',
      picture: 'f-picture',
      badge: 'f-dietary',
      date: 'due',
      subtitle: '',
      link: '',
    });
  });
  it('keeps a chosen field that fits, None as empty, and leaves a gone or unfit one empty', () => {
    const r = resolveSlots(fields, { badge: '', price: 'f-picture', subtitle: 'gone' }, 'grid');
    expect(r.slots).toMatchObject({ badge: '', price: '', subtitle: '', title: 'title' });
    expect(r.missing).toEqual(['subtitle', 'price']);
    expect(slotChoices('price', fields).map((f) => f.id)).toContain('f-price');
    expect(slotChoices('price', fields).map((f) => f.id)).not.toContain('f-picture');
  });
  // The verifier's sheet and the same as card fields: what each part is suggested, whatever the Show.
  const priced = (kind: SlotField['kind']): SlotField[] => [
    { id: 'dish', label: 'Dish', kind: 'text' },
    { id: 'course', label: 'Course', kind: 'text' },
    { id: 'words', label: 'Description', kind: 'text' },
    { id: 'cost', label: 'Cost', kind },
    { id: 'price', label: 'Price', kind },
  ];
  it.each(['number', 'currency', 'text'] as const)(
    'suggests a Price by its name and never Cost, for %s columns',
    (kind) => {
      const none = { subtitle: '', picture: '', badge: '', date: '', link: '' };
      expect(autoSlots(priced(kind))).toEqual({
        title: 'dish',
        body: 'words',
        price: 'price',
        ...none,
      });
      const costOnly = priced(kind).filter((f) => f.id !== 'price');
      expect(autoSlots(costOnly).price).toBe('');
      const cards = priced(kind).map((f) => (f.id === 'dish' ? { ...f, id: 'title' } : f));
      expect(Object.values(autoSlots(cards))).not.toContain('cost');
    },
  );
  it('suggests nothing for a name that says the column is private', () => {
    const own: SlotField[] = [
      { id: 'a', label: 'Name', kind: 'text' },
      { id: 'b', label: 'Internal Details', kind: 'longtext' },
      { id: 'c', label: 'Notes', kind: 'longtext' },
      { id: 'd', label: 'Cost Price', kind: 'currency' },
      { id: 'e', label: 'Supplier', kind: 'choice' },
    ];
    expect(Object.values(autoSlots(own)).filter(Boolean)).toEqual(['a']);
  });
  it('leaves what another Show adds as None once a link is mapped, in the read too', () => {
    const team: SlotField[] = [
      { id: 'n', label: 'Name', kind: 'text' },
      { id: 'r', label: 'Role', kind: 'text' },
      { id: 'p', label: 'Photo', kind: 'image' },
    ];
    const menu = pinnedSlots(team, {}, 'menu');
    expect(menu).toMatchObject({ title: 'n', body: '' });
    expect(resolveSlots(team, menu, 'grid').slots).toMatchObject({ subtitle: '', picture: '' });
    expect(pinnedSlots(team, menu, 'grid')).toMatchObject({ subtitle: '', picture: '' });
    // Never mapped, and its Show swapped with no fields at hand: only the new parts are None.
    const swapped = slotsForShow(undefined, 'menu', 'list');
    expect(swapped).toEqual({ subtitle: '', picture: '', date: '' });
    expect(resolveSlots(team, swapped, 'list').slots).toMatchObject({ title: 'n', picture: '' });
  });
  it('pins every slot of the Show by id, keeping what was chosen', () => {
    expect(pinnedSlots(fields, { price: '', picture: 'f-picture' }, 'menu')).toEqual({
      title: 'title',
      price: '',
      badge: 'f-dietary',
      body: 'description',
      link: '',
      picture: 'f-picture',
    });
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
    expect(seen.every((s) => s.grant === 'g1')).toBe(true);
    // Asked by name for what its slots draw, and nothing else.
    const items = seen.filter((s) => s.path.includes('/items'));
    expect(items).toHaveLength(1);
    const asked = new URL(items[0]!.path, 'https://x').searchParams;
    expect(asked.get('fields')).toBe('status,archived,title,attachments,labels,due,description');
    expect(asked.get('limit')).toBe('500');
  });

  it('pages through a big plan, and stops at the page limit', async () => {
    let pages = 0;
    const deps: ReaderDeps = {
      index: async () => json({ grant: 'g1', expiresAt: 4_000_000_000 }),
      app: async (_app, path) => {
        if (path.endsWith('/plan')) return json({ statuses: [{ status: 's', name: 'S' }] });
        pages++;
        const after = new URL(path, 'https://x').searchParams.get('after');
        expect(after).toBe(pages === 1 ? null : `n${pages - 1}`);
        return json({
          items: [{ id: `i${pages}`, type: 't', fields: { title: `C${pages}`, status: 's' } }],
          next: `n${pages}`,
        });
      },
    };
    const c = await connectedReader(deps).read({ kind: 'cards', itemId: 'p1', name: 'P' });
    expect(pages).toBe(10);
    expect(c.kind === 'cards' && c.total).toBe(10);
  });
});
