// A gallery search with no hits names the gallery that has them (docs/specs/004-interface-design/site-editor.md "The
// category bar"): "Pricing is in Convert", Open Convert opening it with the words kept.
import { describe, expect, it, vi } from 'vitest';
import { blankSite } from '@livesites/templates/site';
import { elsewhereIn, galleryWithHits } from './SectionGallery';
import { siteBarCategories, type GalleryShelf } from './site-bar-categories';
import { CONCEPTS_GALLERY, CONNECTED_GALLERY, SITE_GALLERIES } from './site-galleries';

function shelves(): readonly GalleryShelf[] {
  let every: readonly GalleryShelf[] = [];
  siteBarCategories({
    site: blankSite('Shop'),
    inUse: new Set(),
    canEdit: true,
    describe: false,
    gallery: (_id, _label, _groups, all) => {
      every = all;
      return null;
    },
  });
  return every;
}

describe('a gallery search with no hits here', () => {
  it('lists every gallery, in the bar’s order then More’s', () => {
    expect(shelves().map((s) => s.id)).toEqual(
      [...SITE_GALLERIES, CONNECTED_GALLERY, CONCEPTS_GALLERY].map((g) => g.id),
    );
  });

  it('names the first other gallery the words find, by its best hit’s kind', () => {
    expect(galleryWithHits('pricing', 'heroes', shelves())).toEqual({
      id: 'conversion',
      label: 'Convert',
      kind: 'Pricing',
    });
    // Never the gallery the search is in.
    expect(galleryWithHits('pricing', 'conversion', shelves())?.id).not.toBe('conversion');
    expect(galleryWithHits('zzzqqq', 'heroes', shelves())).toBeNull();
    expect(galleryWithHits('  ', 'heroes', shelves())).toBeNull();
  });

  it('says where, and opens that gallery with the words', () => {
    const open = vi.fn();
    const there = elsewhereIn('heroes', shelves(), open)('pricing');
    expect(there?.hint).toBe('Pricing is in Convert.');
    expect(there?.go.label).toBe('Open Convert');
    there?.go.onClick();
    expect(open).toHaveBeenCalledWith('conversion', 'pricing');
    expect(elsewhereIn('heroes', shelves(), open)('zzzqqq')).toBeNull();
  });
});
