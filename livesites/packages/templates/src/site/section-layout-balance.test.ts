// The shared layouts hold up whatever their content (docs/specs/030-site/section-library.md "Variants"): no empty
// accent slab in a Bento, no art repeated across Cards, no step alone on a row, a Price List's buttons drawn, an
// Index Rows project without a picture set as words alone, and a Filmstrip's heading in its neighbours' column.
import { describe, expect, it } from 'vitest';
import { renderSectionHtml, type SiteNode } from '@livesites/design/site';
import { buildSection } from './index';
import type { ItemContent } from './section-content';
import { stepColumns } from './variants/features';
import { blankSite } from './site-template';

const all = (n: SiteNode): SiteNode[] => [n, ...(n.children ?? []).flatMap(all)];
const named = (root: SiteNode, name: string) => all(root).filter((n) => n.name === name);
const points = (n: number, extra: Partial<ItemContent> = {}): ItemContent[] =>
  Array.from({ length: n }, (_, i) => ({
    title: `Point ${i + 1}`,
    text: 'Words.',
    icon: 'star',
    ...extra,
  }));

describe('Bento', () => {
  it('gives every tile in a pair a picture, each a different built-in one where it has none', () => {
    const root = buildSection(
      'features.bento',
      { heading: 'H', items: points(4) },
      { sample: false },
    ).root;
    const tiles = named(root, 'Item');
    const arts = tiles.map((t) => named(t, 'Item Image')[0]?.props.art);
    expect(arts.every(Boolean)).toBe(true);
    expect(new Set(arts).size).toBe(arts.length);
    // The narrow tile in the accent frames its picture on the page's colour.
    const accent = tiles.filter(
      (t) =>
        t.props.background &&
        'token' in t.props.background &&
        t.props.background.token === 'accent',
    );
    expect(accent).toHaveLength(2);
    for (const t of accent)
      expect(named(t, 'Item Image')[0]!.props.background).toEqual({ token: 'background' });
  });
});

describe('Cards', () => {
  it('draws no built-in art at all when no point has a picture, each card leading with its icon on an accent tile', () => {
    const root = buildSection(
      'features.cards',
      { heading: 'H', items: points(3) },
      { sample: false },
    ).root;
    expect(named(root, 'Item Image')).toHaveLength(0);
    for (const i of named(root, 'Item Icon'))
      expect(i.props.background).toEqual({ token: 'accent' });
  });

  it('gives a card without a picture art no other card shows', () => {
    const items = points(3);
    items[0]!.image = { art: 'arches' };
    items[2]!.image = { art: 'leaf' };
    const root = buildSection('features.cards', { heading: 'H', items }, { sample: false }).root;
    const arts = named(root, 'Item Image').map((n) => n.props.art);
    expect(arts).toHaveLength(3);
    expect(new Set(arts).size).toBe(3);
  });
});

describe('Steps', () => {
  it.each([
    [1, 1],
    [3, 3],
    [4, 4],
    [5, 3],
    [6, 3],
    [7, 4],
    [8, 4],
    [9, 3],
  ])('lays %i steps out %i to a row, never one alone', (n, cols) => {
    expect(stepColumns(n)).toBe(cols);
    if (n > cols) expect(n % cols === 0 || n % cols >= 2).toBe(true);
  });

  it('runs no rule out of the last step of a row', () => {
    const root = buildSection(
      'features.steps',
      { heading: 'H', items: points(5) },
      { sample: false },
    ).root;
    const rules = named(root, 'Item').map((s) => all(s).some((n) => n.type === 'divider'));
    expect(rules).toEqual([true, true, false, true, false]);
  });
});

describe('Price List', () => {
  it("draws the section's buttons", () => {
    const html = renderSectionHtml(
      blankSite(),
      {
        ...buildSection('pricing.menu', {
          heading: 'Prices',
          items: points(2, { meta: '£5' }),
          buttons: [{ text: 'Book Now' }, { text: 'Full List' }],
        }),
        pageId: 'p',
      },
      {},
    );
    expect(html).toContain('Book Now');
    expect(html).toContain('Full List');
  });
});

describe('Index Rows', () => {
  it('sets a project with no picture as words alone, and keeps one that has a picture', () => {
    const items = points(2);
    items[1]!.image = { art: 'sun', alt: 'A sunrise' };
    const root = buildSection('work.index', { heading: 'Roles', items }, { sample: false }).root;
    const rows = named(root, 'Item');
    expect(named(rows[0]!, 'Item Image')).toHaveLength(0);
    expect(named(rows[1]!, 'Item Image')).toHaveLength(1);
  });
});

describe('Filmstrip', () => {
  it('keeps the wide column for its heading and bleeds only the strip', () => {
    const section = { ...buildSection('gallery.strip'), pageId: 'p' };
    expect(section.root.props.width).toBe('wide');
    expect(named(section.root, 'Items')[0]!.props.bleed).toBe(true);
    expect(renderSectionHtml(blankSite(), section, {})).toContain('ls-bleed');
  });
});

describe('Widths', () => {
  it.each(['features.grid', 'features.list', 'features.cards'])('%s takes the wide width', (id) => {
    expect(buildSection(id).root.props.width).toBe('wide');
  });
});
