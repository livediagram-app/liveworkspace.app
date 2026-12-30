import { describe, expect, it } from 'vitest';
import { SITE_TEMPLATES, SITE_TEMPLATE_CATEGORIES } from '@livesites/templates/site';
import {
  BLANK_CARD,
  DESCRIBE_CARD,
  RECOMMENDED_GROUP,
  START_FRESH_GROUP,
  WIREFRAME_CARD,
  categoryLine,
  searchSiteStart,
  siteStartGroups,
} from './site-start-items';
import { bestForWords } from './site-start-cards';

// docs/specs/004-interface-design/site-editor.md "Start a Site".
describe('Start a Site’s groups', () => {
  const groups = siteStartGroups(SITE_TEMPLATES, true);

  it('leads with Recommended and Start Fresh, then every category in the catalogue’s order', () => {
    expect(groups.map((g) => g.name)).toEqual([
      'Recommended',
      'Start Fresh',
      ...SITE_TEMPLATE_CATEGORIES,
    ]);
  });

  it('recommends the first template of each category, and no more', () => {
    const recommended = groups.find((g) => g.id === RECOMMENDED_GROUP)!;
    expect(recommended.templates).toHaveLength(SITE_TEMPLATE_CATEGORIES.length);
    expect(recommended.templates[0]!.id).toBe('bakery');
    expect(new Set(recommended.templates.map((t) => t.category)).size).toBe(
      SITE_TEMPLATE_CATEGORIES.length,
    );
  });

  it('holds Blank Site, Describe It and the wireframe under Start Fresh; Describe It only where AI can be asked', () => {
    expect(groups.find((g) => g.id === START_FRESH_GROUP)!.fresh).toEqual([
      BLANK_CARD,
      DESCRIBE_CARD,
      WIREFRAME_CARD,
    ]);
    const noAi = siteStartGroups(SITE_TEMPLATES, false).find((g) => g.id === START_FRESH_GROUP)!;
    expect(noAi.fresh).toEqual([BLANK_CARD, WIREFRAME_CARD]);
    expect(noAi.line).not.toContain('AI');
  });

  it('places every template in its category once', () => {
    const listed = groups
      .filter((g) => g.id !== RECOMMENDED_GROUP)
      .flatMap((g) => g.templates.map((t) => t.id));
    expect(listed.sort()).toEqual(SITE_TEMPLATES.map((t) => t.id).sort());
  });

  it('says what a category is for from its first templates', () => {
    expect(categoryLine([{ label: 'Bakery or cafe' }, { label: 'Restaurant' }])).toBe(
      'Bakery or cafe and restaurant.',
    );
    expect(
      categoryLine([
        { label: 'Bakery or cafe' },
        { label: 'Restaurant' },
        { label: 'BBQ joint' },
        { label: 'Pub' },
      ]),
    ).toBe('Bakery or cafe, restaurant, BBQ joint and 1 more.');
    expect(categoryLine([{ label: 'Wedding' }])).toBe('Wedding.');
    expect(categoryLine([])).toBe('');
  });
});

describe('Start a Site’s search', () => {
  const groups = siteStartGroups(SITE_TEMPLATES, true);
  const ids = (q: string) =>
    searchSiteStart(groups, q).flatMap((g) => [...g.fresh, ...g.templates.map((t) => t.id)]);

  it('finds nothing for no words', () => {
    expect(searchSiteStart(groups, '  ')).toEqual([]);
  });

  it('lists each match once, under its own category, never under Recommended', () => {
    const found = searchSiteStart(groups, 'bakery');
    expect(found.map((g) => g.group)).not.toContain(RECOMMENDED_GROUP);
    expect(ids('bakery').filter((id) => id === 'bakery')).toHaveLength(1);
  });

  it("finds Start Fresh's cards by what someone would type for them", () => {
    expect(ids('ai')).toContain(DESCRIBE_CARD);
    expect(ids('blank')).toContain(BLANK_CARD);
    expect(ids('wireframe')).toContain(WIREFRAME_CARD);
    expect(ids('a')).not.toContain(DESCRIBE_CARD);
  });

  it('leads with the template whose label names the words, plural or not', () => {
    expect(bestForWords({ id: 'bakery', label: 'Bakery or cafe' })).toEqual([
      'bakery',
      'Bakery',
      'cafe',
      'bakerys',
      'Bakerys',
      'cafes',
    ]);
  });
});
