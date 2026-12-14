import { describe, expect, it } from 'vitest';
import type { PublicRoadmapColumn } from '@liveplanner/api-schema';
import {
  EMPTY_VIEW,
  cardMatches,
  cardOrder,
  cardTypesOf,
  readViewState,
  shownColumns,
  similarCards,
  viewSearch,
} from './roadmap-view-state';

// What the visitor looks at on a public roadmap (docs/specs/026-plan/public-roadmap.md "What a visitor sees"): the
// address round trip, search, filters, sort, the duplicate hint and the idea view's order.

const COLUMNS: PublicRoadmapColumn[] = [
  {
    name: 'Now',
    color: null,
    count: 3,
    cards: [
      { id: 'a', title: 'Dark mode', votes: 2, type: 'Feature', labels: ['UI'], voted: true },
      { id: 'b', title: 'Café menu', votes: 7, type: 'Bug', summary: 'Prices wrong' },
      { id: 'c', title: 'CSV export', votes: 2, type: 'Feature', number: 4, ref: 'F-4' },
    ],
  },
  {
    name: 'Later',
    color: '#047857',
    count: 1,
    cards: [{ id: 'd', title: 'Exports to Excel', votes: 0 }],
  },
];

describe('the address', () => {
  it('round-trips every part, and leaves the defaults out', () => {
    const state = {
      q: 'dark',
      sort: 'votes',
      type: 'Bug',
      voted: true,
      view: 'list',
      idea: 'x1',
    } as const;
    expect(viewSearch(state)).toBe('?q=dark&sort=votes&type=Bug&voted=1&view=list&idea=x1');
    expect(readViewState(viewSearch(state))).toEqual(state);
    expect(viewSearch(EMPTY_VIEW)).toBe('');
  });

  it('ignores what it does not know and bounds what it keeps', () => {
    const read = readViewState(
      `?sort=random&view=grid&voted=yes&q=${'x'.repeat(500)}&idea=${'i'.repeat(300)}`,
    );
    expect(read).toMatchObject({ sort: 'board', view: null, voted: false, idea: null });
    expect(read.q).toHaveLength(100);
  });
});

describe('search and filters', () => {
  it('matches every word over number, title, summary, type and labels, accents folded', () => {
    expect(cardMatches(COLUMNS[0]!.cards[1]!, 'cafe prices')).toBe(true);
    expect(cardMatches(COLUMNS[0]!.cards[2]!, 'f-4')).toBe(true);
    expect(cardMatches(COLUMNS[0]!.cards[0]!, 'ui dark')).toBe(true);
    expect(cardMatches(COLUMNS[0]!.cards[0]!, 'dark bug')).toBe(false);
    expect(cardMatches(COLUMNS[0]!.cards[0]!, '   ')).toBe(true);
  });

  it('keeps the board counts when nothing filters, and counts what shows when something does', () => {
    expect(shownColumns(COLUMNS, EMPTY_VIEW).map((c) => c.count)).toEqual([3, 1]);
    const bugs = shownColumns(COLUMNS, { ...EMPTY_VIEW, type: 'Bug' });
    expect(bugs.map((c) => c.cards.map((x) => x.id))).toEqual([['b'], []]);
    expect(bugs.map((c) => c.count)).toEqual([1, 0]);
    expect(
      shownColumns(COLUMNS, { ...EMPTY_VIEW, voted: true })[0]!.cards.map((c) => c.id),
    ).toEqual(['a']);
  });

  it('sorts by votes, keeping the board order between equal counts', () => {
    expect(
      shownColumns(COLUMNS, { ...EMPTY_VIEW, sort: 'votes' })[0]!.cards.map((c) => c.id),
    ).toEqual(['b', 'a', 'c']);
  });

  it('lists the card types in first-seen order', () => {
    expect(cardTypesOf(COLUMNS)).toEqual(['Feature', 'Bug']);
  });
});

describe('similar cards', () => {
  it('finds titles sharing words, a word matching its longer form, most shared first', () => {
    expect(similarCards(COLUMNS, 'Export to Excel please').map((c) => c.id)).toEqual(['d', 'c']);
  });

  it('finds nothing for common words alone or a short title', () => {
    expect(similarCards(COLUMNS, 'please add the option')).toEqual([]);
    expect(similarCards(COLUMNS, 'ab')).toEqual([]);
  });

  it('stays quick at the page’s largest', () => {
    const big = Array.from({ length: 8 }, (_, i) => ({
      name: `C${i}`,
      color: null,
      count: 200,
      cards: Array.from({ length: 200 }, (_, j) => ({
        id: `${i}-${j}`,
        title: `Idea number ${j} about exports dashboards reports and ${i}`,
        votes: j,
      })),
    }));
    // CPU time, so a busy runner's waiting is not counted.
    const start = process.cpuUsage();
    similarCards(big, 'Exports for reports dashboards in bulk');
    shownColumns(big, { ...EMPTY_VIEW, q: 'exports reports', sort: 'votes' });
    const used = process.cpuUsage(start);
    expect((used.user + used.system) / 1000).toBeLessThan(150);
  });
});

it('gives the order the page shows the cards in', () => {
  expect(cardOrder(COLUMNS)).toEqual(['a', 'b', 'c', 'd']);
});
