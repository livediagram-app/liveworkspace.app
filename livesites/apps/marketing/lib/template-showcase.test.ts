import { describe, expect, it } from 'vitest';
import { galleryTemplates, type GalleryTemplate } from './template-gallery';
import { SHOWCASE_ALL_LIMIT, shelfSlug, templateShelves } from './template-showcase';

// docs/specs/019-marketing/marketing-site.md "Brought up to the other apps' standard": the showcase by category.
const t = (id: string, category: string): GalleryTemplate => ({
  id,
  name: id,
  title: id,
  label: id,
  blurb: id,
  category,
  categoryId: category.toLowerCase(),
  pages: ['Home'],
  words: [],
});

describe('the template showcase', () => {
  it('puts All first, then each category in the order the catalogue first lists one', () => {
    const shelves = templateShelves([
      t('a', 'Food & Drink'),
      t('b', 'Creative'),
      t('c', 'Food & Drink'),
    ]);
    expect(shelves.map((s) => [s.id, s.name, s.count])).toEqual([
      ['all', 'All', 3],
      ['food-drink', 'Food & Drink', 2],
      ['creative', 'Creative', 1],
    ]);
    expect(shelves[1]!.templates.map((x) => x.id)).toEqual(['a', 'c']);
  });

  it('caps All at the limit but counts every template, and a category shows all of its own', () => {
    const many = Array.from({ length: SHOWCASE_ALL_LIMIT + 4 }, (_, i) => t(`t${i}`, 'Business'));
    const [all, business] = templateShelves(many);
    expect(all!.templates).toHaveLength(SHOWCASE_ALL_LIMIT);
    expect(all!.count).toBe(SHOWCASE_ALL_LIMIT + 4);
    expect(business!.templates).toHaveLength(SHOWCASE_ALL_LIMIT + 4);
  });

  it('covers every site template the catalogue has, each on its category’s shelf', () => {
    const shelves = templateShelves();
    const onCategories = shelves.slice(1).flatMap((s) => s.templates.map((x) => x.id));
    expect(onCategories.sort()).toEqual(
      galleryTemplates()
        .map((x) => x.id)
        .sort(),
    );
    for (const s of shelves) expect(s.id).toMatch(/^[a-z0-9-]+$/);
  });

  it('slugs a category name for an element id', () => {
    expect(shelfSlug('Property & Travel')).toBe('property-travel');
    expect(shelfSlug('Health & Wellness')).toBe('health-wellness');
  });
});
