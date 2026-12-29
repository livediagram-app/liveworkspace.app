import { describe, expect, it } from 'vitest';
import { SITE_TEMPLATES } from '@livesites/templates/site';
import { matchesTemplate, templateRank } from './template-filter';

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
describe('Start a Site’s search', () => {
  it('finds a template by a word of its name, label, category or keywords, from its start', () => {
    expect(matchesTemplate(LIST[0]!, 'bake')).toBe(true);
    expect(matchesTemplate(LIST[0]!, 'Sourdough')).toBe(true);
    expect(matchesTemplate(LIST[0]!, 'food drink')).toBe(true);
    expect(matchesTemplate(LIST[0]!, 'ough')).toBe(false);
    expect(matchesTemplate(LIST[0]!, '  ')).toBe(true);
  });

  it('ranks a template its label or id names before one that only mentions it', () => {
    expect(templateRank(LIST[2]!, 'wedding')).toBe(0);
    expect(templateRank(LIST[3]!, 'wedding')).toBe(2);
    expect(templateRank(LIST[0]!, 'food')).toBe(1);
  });

  it('finds the real bakery, wedding and plumber by the words people use', () => {
    const find = (q: string) =>
      SITE_TEMPLATES.filter((x) => matchesTemplate(x, q)).map((x) => x.id);
    expect(find('bakery')).toContain('bakery');
    expect(find('weddings')).toContain('wedding');
    expect(find('plumber')).toContain('plumber');
  });
});
