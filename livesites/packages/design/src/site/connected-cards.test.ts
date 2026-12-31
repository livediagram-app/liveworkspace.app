// A Cards section drawn (docs/specs/050-connected-content/connected-content.md "Cards"): every Show, the slots
// the read resolved, links, a sheet's rows, done ticks, escaping and no script.
import { resolveSlots, type ConnectedCards } from '@liveworkspace/connected-content';
import { describe, expect, it } from 'vitest';
import {
  CARDS_SHOWS,
  defaultSiteTheme,
  parseSource,
  renderSitePage,
  type SectionSource,
  type Site,
} from './index';

const PIC = '/api/images/img_tart?p=plan1';

const read: Omit<ConnectedCards, 'slots'> = {
  kind: 'cards',
  name: 'Spring Menu',
  fields: [
    { id: 'title', label: 'Title', kind: 'text' },
    { id: 'description', label: 'Description', kind: 'longtext' },
    { id: 'status', label: 'Status', kind: 'status' },
    { id: 'labels', label: 'Labels', kind: 'labels' },
    { id: 'due', label: 'Due', kind: 'date' },
    { id: 'f-price', label: 'Price', kind: 'currency' },
    { id: 'f-stock', label: 'Stock', kind: 'number' },
    { id: 'f-photo', label: 'Photo', kind: 'image' },
    { id: 'f-veg', label: 'Vegetarian', kind: 'checkbox' },
  ],
  columns: [
    { status: 'starters', name: 'Starters' },
    { status: 'mains', name: 'Mains' },
    { status: 'empty', name: 'Specials' },
    { status: 'done', name: 'Off the Menu', done: true },
  ],
  cards: [
    {
      id: 'c1',
      status: 'starters',
      done: false,
      values: {
        title: 'Soup <of the Day>',
        description: 'Leek and potato, warm bread.',
        'f-price': '£6.50',
        'f-stock': '12',
        labels: ['Vegan', 'Gluten Free'],
        due: '2026-03-02',
        'f-veg': 'true',
      },
    },
    {
      id: 'c2',
      status: 'mains',
      done: false,
      values: { title: 'Apple Tart', 'f-price': '£8.00', 'f-photo': PIC, due: '2026-01-15' },
    },
    { id: 'c3', status: 'done', done: true, values: { title: 'Winter Stew', 'f-price': '£12.00' } },
  ],
  total: 3,
  version: 'v',
};
/** The content as the read answers it for a source: its slots resolved. */
const contentFor = (s: SectionSource): ConnectedCards => ({
  ...read,
  slots: s.kind === 'cards' ? resolveSlots(read.fields, s.slots, s.show).slots : {},
});
const menu = contentFor({
  kind: 'cards',
  app: 'liveplanner',
  itemId: 'plan1',
  name: '',
  sort: 'board',
  count: 0,
  show: 'grid',
});

const source = (over: Partial<Extract<SectionSource, { kind: 'cards' }>> = {}): SectionSource => ({
  kind: 'cards',
  app: 'liveplanner',
  itemId: 'plan1',
  name: 'Spring Menu',
  sort: 'board',
  count: 0,
  show: 'grid',
  ...over,
});

function draw(s: SectionSource, content: ConnectedCards = contentFor(s), editor = false): string {
  const site: Site = {
    v: 1,
    settings: { name: 'Bistro' },
    theme: defaultSiteTheme(),
    pages: [{ id: 'home', route: '/', title: 'Home' }],
    sections: [
      {
        id: 'sc',
        pageId: 'home',
        kind: 'cards',
        source: s,
        root: { id: 'r', type: 'section', props: {} },
      },
    ],
  };
  return renderSitePage(site, 'home', { connected: { sc: content }, editor }).html;
}

describe('Cards', () => {
  it('draws every Show, escaped, with no script', () => {
    for (const show of CARDS_SHOWS) {
      const html = draw(source({ show }));
      expect(html).toContain('Soup &lt;of the Day&gt;');
      expect(html).not.toContain('Soup <of');
      expect(html).not.toMatch(/<script|\son[a-z]+=/i);
    }
  });

  it('picks the slots automatically: the Price, the image as Picture, and never a number as Subtitle', () => {
    const html = draw(source());
    expect(html).toContain('£6.50');
    expect(html).not.toContain('Stock: 12');
    expect(draw(source({ slots: { subtitle: 'f-stock' } }))).toContain('Stock: 12');
    expect(html).toContain('src="/api/images/img_tart?p=plan1"');
    expect(html).toContain('Leek and potato');
    expect(html).toContain('>Vegan<');
    expect(html).toContain('2 March 2026');
  });

  it('follows a chosen slot and None, and draws nothing for a field that is gone', () => {
    const chosen = draw(source({ slots: { badge: 'f-veg', price: '', subtitle: 'f-gone' } }));
    expect(chosen).toContain('>Vegetarian<');
    expect(chosen).not.toContain('£6.50');
    expect(chosen).not.toContain('Stock: 12');
  });

  it('opens a card by its Link, a web address only, in every Show that has one', () => {
    const withLink = (url: string, show: (typeof CARDS_SHOWS)[number]) => {
      const content = {
        ...contentFor(source({ show })),
        fields: [...read.fields, { id: 'f-link', label: 'Page', kind: 'link' as const }],
        cards: [{ ...read.cards[0]!, values: { ...read.cards[0]!.values, 'f-link': url } }],
      };
      content.slots = { ...content.slots, link: 'f-link' };
      return draw(source({ show }), content);
    };
    for (const show of ['grid', 'list', 'menu', 'table', 'agenda'] as const) {
      const html = withLink('https://book.example/a?b=1&c=2', show);
      expect(html).toContain('href="https://book.example/a?b=1&amp;c=2" rel="noopener">Soup');
      expect(withLink('javascript:alert(1)', show)).not.toContain('javascript:');
    }
  });

  it('draws Menu grouped by column, with a dotted leader to each price, and leaves empty columns out', () => {
    const html = draw(source({ show: 'menu' }));
    expect(html).toContain('>Starters</h3>');
    expect(html).toContain('>Mains</h3>');
    expect(html).not.toContain('Specials');
    expect(html).toContain('ls-cx-mi-dots');
    expect(html.indexOf('Soup')).toBeLessThan(html.indexOf('Apple Tart'));
  });

  it('draws Reminders with round ticks, a done card struck through', () => {
    const html = draw(source({ show: 'checklist' }));
    expect(html).toContain('<details class="ls-cx-rg" open>');
    expect(html).toContain('aria-label="Done"');
    expect(html).toContain('<s>Winter Stew</s>');
    expect(html.match(/aria-label="Not done"/g)).toHaveLength(2);
  });

  it('draws Table with the fields as its headers and the numbers aligned', () => {
    const html = draw(source({ show: 'table', slots: { subtitle: 'f-stock' } }));
    // The region is named for what it is, never for the plan behind it.
    expect(html).toContain('role="region" aria-label="Table"');
    expect(html).not.toContain('Spring Menu');
    expect(html).toContain('<th scope="col">Title</th>');
    expect(html).toContain('<th scope="col" class="ls-num">Price</th>');
    expect(html).toContain('<td class="ls-num">12</td>');
  });

  it('draws Board columns with their counts', () => {
    const html = draw(source({ show: 'board' }));
    expect(html).toContain('>Starters</h3><span class="ls-cx-count" aria-label="1 card">1</span>');
  });

  it('draws Agenda by date, soonest first, the cards with no date last', () => {
    const html = draw(source({ show: 'agenda' }));
    const tart = html.indexOf('Apple Tart');
    const soup = html.indexOf('Soup');
    expect(tart).toBeLessThan(soup);
    expect(html.indexOf('No Date')).toBeGreaterThan(soup);
    expect(html).toContain('datetime="2026-01-15"');
  });

  it('draws the cards in the order the read gave them', () => {
    const list = { ...menu, cards: [...menu.cards].reverse() };
    const html = draw(source({ show: 'list' }), list);
    expect(html.indexOf('Winter Stew')).toBeLessThan(html.indexOf('Soup'));
  });

  it('says so with no cards', () => {
    const none = { ...menu, cards: [] };
    expect(draw(source(), none, true)).toContain('Spring Menu has no cards to show.');
    // A visitor never learns the plan's name.
    expect(draw(source(), none)).toContain('Nothing to show yet.');
    expect(draw(source(), none)).not.toContain('Spring Menu');
  });

  it('parses a link: filters kept, count bounded, unknown slots dropped', () => {
    const parsed = parseSource('cards', {
      ...source({ board: 'b1', column: 'starters', hideDone: true, count: 500 }),
      slots: { price: 'f-price', badge: '', odd: 'x', title: 'bad id!' },
    });
    expect(parsed).toMatchObject({ board: 'b1', column: 'starters', hideDone: true, count: 100 });
    expect((parsed as { slots?: object }).slots).toEqual({ price: 'f-price', badge: '' });
  });
  it('parses a sheet with its own settings, bounded, and none of a board', () => {
    const parsed = parseSource('cards', {
      ...source({ show: 'checklist', board: 'b1', hideDone: true }),
      sheet: 's1',
      groupBy: 'c1',
      where: 'c2',
      is: `  ${'x'.repeat(120)}`,
      sortBy: 'c3',
      reverse: true,
    });
    expect(parsed).toEqual({
      kind: 'cards',
      app: 'liveplanner',
      itemId: 'plan1',
      name: 'Spring Menu',
      sheet: 's1',
      groupBy: 'c1',
      where: 'c2',
      is: 'x'.repeat(100),
      sortBy: 'c3',
      reverse: true,
      sort: 'board',
      count: 0,
      show: 'list',
    });
    // A filter with nothing to match is no filter, and a bad id is dropped.
    const loose = parseSource('cards', {
      ...source(),
      sheet: 's1',
      where: 'c2',
      is: ' ',
      sortBy: '?',
    });
    expect(loose).not.toHaveProperty('where');
    expect(loose).not.toHaveProperty('sortBy');
    // A plan's cards never carry a sheet's settings.
    expect(parseSource('cards', { ...source(), where: 'c2', is: 'x' })).not.toHaveProperty('where');
  });

  it('draws a sheet stored as Reminders as a List, and leaves what is stored', () => {
    const old = source({ sheet: 's1', show: 'checklist' });
    const before = structuredClone(old);
    const html = draw(old);
    expect(html).toContain('ls-cx-klist');
    expect(html).not.toContain('ls-cx-tick');
    expect(old).toEqual(before);
    expect(draw(source({ show: 'checklist' }))).toContain('ls-cx-tick');
  });

  it('says a sheet has no rows to show', () => {
    const s = source({ sheet: 's1' });
    const none = { ...menu, cards: [] };
    expect(draw(s, none, true)).toContain('Spring Menu has no rows to show.');
    expect(draw(s, none)).toContain('Nothing to show yet.');
    expect(draw(s, none)).not.toContain('Spring Menu');
  });
});
