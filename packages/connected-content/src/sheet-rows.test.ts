import { describe, expect, it } from 'vitest';
import type { SheetChoice } from './cards';
import { fixtureCards } from './fixtures-more';
import { connectedReader, type ReaderDeps } from './reader';
import { rowsQuery, sheetPicture, sheetRowsOf } from './sheet-rows';
import { ReadFailure, type CardsRef } from './types';

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
const src = (over: Partial<CardsRef> = {}): CardsRef => ({
  kind: 'cards',
  itemId: 'plan_menu',
  sheet: 'sheet_menu',
  ...over,
});

const sheet: SheetChoice = {
  id: 's1',
  name: 'Team',
  columns: [
    { id: 'a', label: 'Name', kind: 'text' },
    { id: 'b', label: 'Role', kind: 'text' },
    { id: 'p', label: 'Photo', kind: 'image' },
    { id: 'l', label: 'Page', kind: 'link' },
    { id: 'd', label: 'Started', kind: 'date' },
  ],
};

describe('a sheet as a section', () => {
  it('reads a menu, a team and an events list, each holding only its mapped columns', () => {
    const menu = fixtureCards(src({ show: 'menu', groupBy: 'm-course' }), 'Menu');
    expect(menu.columns.map((c) => c.name)).toEqual(['Starters', 'Mains', 'Desserts']);
    expect(menu.cards[1]).toMatchObject({
      status: 'Starters',
      values: { 'm-dish': 'Harbour Crab on Toast', 'm-price': '£9.50' },
    });
    // A column nothing maps, "Cost to Us", never leaves the sheet.
    expect(JSON.stringify(menu)).not.toContain('£4.20');
    expect(JSON.stringify(menu)).not.toContain('Cost');
    const team = fixtureCards(src({ sheet: 'sheet_team' }), 'Team');
    expect(team.slots).toMatchObject({ title: 't-name', subtitle: 't-role', picture: 't-photo' });
    const events = fixtureCards(
      src({ sheet: 'sheet_events', show: 'agenda', sortBy: 'e-date' }),
      'On',
    );
    expect(events.slots).toMatchObject({ title: 'e-name', date: 'e-date', link: 'e-link' });
    expect(events.cards.map((c) => c.values['e-date'])).toEqual([
      '2027-03-20',
      '2027-03-27',
      '2027-04-10',
    ]);
  });

  it('asks for the mapped columns only, with the filter, order, group and count', () => {
    const q = rowsQuery(
      sheet,
      src({
        show: 'menu',
        slots: { title: 'a', price: '', badge: '', body: 'b', link: '' },
        groupBy: 'b',
        where: 'd',
        is: 'x',
        sortBy: 'a',
        reverse: true,
        count: 5,
      }),
    )!;
    expect(Object.fromEntries(q)).toEqual({
      sheet: 's1',
      cols: 'a,b',
      limit: '5',
      group: 'b',
      where: 'd',
      is: 'x',
      sort: 'a',
      reverse: '1',
    });
    // A Show that doesn't group never asks for the groups.
    expect(rowsQuery(sheet, src({ groupBy: 'b' }))!.has('group')).toBe(false);
  });

  it('reads a sheet stored as Reminders as the List it is drawn as, publishing nothing it did not show', () => {
    const slots = { title: 'a', badge: '', date: 'd' };
    const as = (show: string) => src({ show, groupBy: 'b', slots });
    expect(String(rowsQuery(sheet, as('checklist')))).toBe(String(rowsQuery(sheet, as('list'))));
    expect(rowsQuery(sheet, as('checklist'))!.get('cols')).toBe('a,d');
    const answer = { rows: [{ id: 'r', values: { a: 'Ann' } }], total: 1 };
    expect(sheetRowsOf(sheet, answer, as('checklist'), '')).toEqual(
      sheetRowsOf(sheet, answer, as('list'), ''),
    );
  });

  it('shows no rows when the filter column is gone, and leaves a gone sort or group off', () => {
    expect(rowsQuery(sheet, src({ where: 'zz', is: 'On Sale' }))).toBeNull();
    const q = rowsQuery(sheet, src({ show: 'menu', groupBy: 'zz', sortBy: 'yy' }))!;
    expect(q.has('group') || q.has('sort')).toBe(false);
    const c = sheetRowsOf(sheet, { rows: [], total: 0 }, src({ where: 'zz', sortBy: 'yy' }), '');
    expect(c.lost).toEqual(['where', 'sortBy']);
    // Every part set to None: nothing to ask for.
    const none = {
      title: '',
      subtitle: '',
      price: '',
      badge: '',
      picture: '',
      date: '',
      body: '',
      link: '',
    };
    expect(rowsQuery(sheet, src({ slots: none }))).toBeNull();
  });

  it('checks every value again, and drops a column it did not ask for', () => {
    const c = sheetRowsOf(
      sheet,
      {
        rows: [
          {
            id: 'r1',
            values: {
              a: 'Ada',
              b: 'Baker',
              p: 'https://sites.example/api/images/private1',
              l: 'javascript:alert(1)',
              d: 'soon',
              secret: 'Salary 90k',
            },
          },
        ],
        total: 1,
      },
      src(),
      '',
    );
    expect(c.cards[0]!.values).toEqual({ a: 'Ada', b: 'Baker' });
  });

  it("takes a picture from the web over https, never one of the platform's own", () => {
    expect(sheetPicture('https://pics.example/a.jpg')).toBe('https://pics.example/a.jpg');
    for (const bad of [
      'http://pics.example/a.jpg',
      '/api/images/abc',
      'https://livesites.example/api/images/abc?p=x',
      'https://livesites.example/api/%69mages/abc',
      'data:image/png;base64,AA',
      'https://',
    ])
      expect(sheetPicture(bad)).toBeNull();
  });
});

describe('the reader asks liveplanner for a sheet', () => {
  const deps = (paths: string[], sheets: unknown[], status = 200): ReaderDeps => ({
    index: async () => json({ grant: 'g1', expiresAt: 4_000_000_000 }),
    app: async (_app, path, init) => {
      expect(new Headers(init?.headers).get('X-Index-Grant')).toBe('g1');
      paths.push(path);
      if (path.includes('/sheet-columns')) return json({ sheets }, status);
      return json({ rows: [{ id: 'r1', values: { a: 'Ada' } }], total: 240 });
    },
  });

  it('reads the headings, then the rows', async () => {
    const paths: string[] = [];
    const c = await connectedReader(deps(paths, [sheet])).read({
      ...src({ itemId: 'p1', sheet: 's1' }),
      name: 'Team',
    });
    expect(paths[0]).toBe('/api/projects/p1/sheet-columns?sheet=s1');
    expect(paths[1]).toContain('/api/projects/p1/sheet-rows?sheet=s1&cols=');
    expect(c.kind === 'cards' && c.total).toBe(240);
  });

  it('says when the sheet is gone', async () => {
    await expect(
      connectedReader(deps([], [])).read({ ...src({ itemId: 'p1', sheet: 's1' }), name: '' }),
    ).rejects.toBeInstanceOf(ReadFailure);
    await expect(
      connectedReader(deps([], [], 404)).read({ ...src({ itemId: 'p1', sheet: 's1' }), name: '' }),
    ).rejects.toBeInstanceOf(ReadFailure);
  });

  it("refuses a sheet of a plan the person can't open, before asking the plan", async () => {
    let asked = 0;
    const reader = connectedReader({
      index: async () => json({ error: 'forbidden' }, 403),
      app: async () => {
        asked++;
        return json({});
      },
    });
    await expect(
      reader.read({ ...src({ itemId: 'p1', sheet: 's1' }), name: '' }),
    ).rejects.toBeInstanceOf(ReadFailure);
    expect(asked).toBe(0);
  });
});
