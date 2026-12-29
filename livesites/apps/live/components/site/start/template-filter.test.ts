import { describe, expect, it } from 'vitest';
import { SITE_TEMPLATES, SITE_TEMPLATE_CATEGORIES } from '@livesites/templates/site';
import { ALL_TEMPLATES, matchesTemplate, templateChips, templateSections } from './template-filter';

const t = (id: string, category: string, keywords: string[] = []) =>
  ({
    id,
    name: `${id} site`,
    label: `${id} label`,
    blurb: 'A line about it.',
    category,
    keywords,
  }) as unknown as (typeof SITE_TEMPLATES)[number];

const LIST = [
  t('bakery', 'Food & Drink', ['sourdough', 'cafe']),
  t('pub', 'Food & Drink', ['sunday roast']),
  t('wedding', 'Events', ['rsvp']),
  t('photographer', 'Creative', ['wedding photography']),
];

// docs/specs/030-site/site-templates.md "In Start a Site".
describe('From a Template’s list', () => {
  it('finds a template by a word of its name, label, category or keywords, from its start', () => {
    expect(matchesTemplate(LIST[0]!, 'bake')).toBe(true);
    expect(matchesTemplate(LIST[0]!, 'Sourdough')).toBe(true);
    expect(matchesTemplate(LIST[0]!, 'food drink')).toBe(true);
    expect(matchesTemplate(LIST[0]!, 'ough')).toBe(false);
    expect(matchesTemplate(LIST[0]!, '  ')).toBe(true);
  });

  it('shows every category in its own section under All, with nothing typed', () => {
    const sections = templateSections(LIST, ALL_TEMPLATES, '');
    expect(sections.map((s) => s.label)).toEqual(['Food & Drink', 'Creative', 'Events']);
    expect(sections[0]!.templates.map((x) => x.id)).toEqual(['bakery', 'pub']);
  });

  it('shows one run for a category or for words typed', () => {
    expect(templateSections(LIST, 'food-drink', '')).toEqual([
      { id: null, label: null, templates: [LIST[0], LIST[1]] },
    ]);
    expect(templateSections(LIST, ALL_TEMPLATES, 'wedding')[0]!.templates.map((x) => x.id)).toEqual(
      ['wedding', 'photographer'],
    );
    expect(templateSections(LIST, 'events', 'sourdough')).toEqual([]);
  });

  it('counts what each chip would show for the words typed, leaving out the empty ones but the chosen', () => {
    expect(templateChips(LIST, '', ALL_TEMPLATES)).toEqual([
      { id: 'all', label: 'All', count: 4 },
      { id: 'food-drink', label: 'Food & Drink', count: 2 },
      { id: 'creative', label: 'Creative', count: 1 },
      { id: 'events', label: 'Events', count: 1 },
    ]);
    expect(templateChips(LIST, 'roast', 'events').map((c) => [c.id, c.count])).toEqual([
      ['all', 1],
      ['food-drink', 1],
      ['events', 0],
    ]);
  });

  it('offers a chip for every category of the real templates', () => {
    const chips = templateChips(SITE_TEMPLATES, '', ALL_TEMPLATES);
    expect(chips.map((c) => c.label)).toEqual(['All', ...SITE_TEMPLATE_CATEGORIES]);
    expect(chips[0]!.count).toBe(SITE_TEMPLATES.length);
  });

  it('finds the real bakery and wedding by the words people use', () => {
    const find = (q: string) =>
      templateSections(SITE_TEMPLATES, ALL_TEMPLATES, q).flatMap((s) =>
        s.templates.map((x) => x.id),
      );
    expect(find('bakery')).toContain('bakery');
    expect(find('wedding')).toContain('wedding');
    expect(find('plumber')).toContain('plumber');
  });

  it('lists the template a search names first, before those that only mention it', () => {
    const find = (q: string) =>
      templateSections(SITE_TEMPLATES, ALL_TEMPLATES, q).flatMap((s) =>
        s.templates.map((x) => x.id),
      );
    expect(find('wedding')[0]).toBe('wedding');
    expect(find('wedding').length).toBeGreaterThan(1);
    expect(find('bakery')[0]).toBe('bakery');
    expect(find('weddings')[0]).toBe('wedding');
    expect(find('florists')[0]).toBe('florist');
  });
});
