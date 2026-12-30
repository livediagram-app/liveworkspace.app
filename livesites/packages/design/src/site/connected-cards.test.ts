// A Cards section drawn (docs/specs/050-connected-content/connected-content.md "Cards"): every Show, the field
// mapping with its Automatic picks and fallbacks, sort and count at draw time, done ticks, escaping and no script.
import type { ConnectedCards } from '@liveworkspace/connected-content';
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

const menu: ConnectedCards = {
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
  version: 'v',
};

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

function draw(s: SectionSource, content: ConnectedCards = menu, editor = false): string {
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

  it('picks the slots automatically: the currency as Price, the number as Subtitle, the image as Picture', () => {
    const html = draw(source());
    expect(html).toContain('£6.50');
    expect(html).toContain('Stock: 12');
    expect(html).toContain('src="/api/images/img_tart?p=plan1"');
    expect(html).toContain('Leek and potato');
    expect(html).toContain('>Vegan<');
    expect(html).toContain('2 March 2026');
  });

  it('follows a chosen slot, None, and falls back to Automatic for a field that is gone', () => {
    const chosen = draw(source({ slots: { badge: 'f-veg', price: '', subtitle: 'f-gone' } }));
    expect(chosen).toContain('>Vegetarian<');
    expect(chosen).not.toContain('£6.50');
    expect(chosen).toContain('Stock: 12');
    // A slot naming a field of the wrong kind is Automatic too.
    expect(draw(source({ slots: { price: 'labels' } }))).toContain('£6.50');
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
    const html = draw(source({ show: 'table' }));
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

  it('sorts and counts at draw time', () => {
    const byTitle = draw(source({ show: 'list', sort: 'title' }));
    expect(byTitle.indexOf('Apple Tart')).toBeLessThan(byTitle.indexOf('Soup'));
    const byDate = draw(source({ show: 'list', sort: 'date' }));
    expect(byDate.indexOf('Apple Tart')).toBeLessThan(byDate.indexOf('Soup'));
    const two = draw(source({ show: 'list', count: 2 }));
    expect(two).not.toContain('Winter Stew');
  });

  it('says so with no cards', () => {
    expect(draw(source(), { ...menu, cards: [] })).toContain('Spring Menu has no cards to show.');
  });

  it('parses a link: filters kept, count bounded, unknown slots dropped', () => {
    const parsed = parseSource('cards', {
      ...source({ board: 'b1', column: 'starters', hideDone: true, count: 500 }),
      slots: { price: 'f-price', badge: '', odd: 'x', title: 'bad id!' },
    });
    expect(parsed).toMatchObject({ board: 'b1', column: 'starters', hideDone: true, count: 100 });
    expect((parsed as { slots?: object }).slots).toEqual({ price: 'f-price', badge: '' });
  });
});
