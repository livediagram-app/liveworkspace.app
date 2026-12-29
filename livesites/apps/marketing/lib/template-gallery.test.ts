import { describe, expect, it } from 'vitest';
import { SITE_TEMPLATES, siteTemplateCategoryId } from '@livesites/templates/site';
import { galleryTemplate, galleryTemplates } from './template-gallery';
import { TEMPLATE_SEARCH_WORDS, TEMPLATE_TITLES } from './template-copy';

// docs/specs/019-marketing/marketing-site.md "Template gallery": the site's templates are Start a Site's, the same
// ids, names and order, so the marketing site never offers a template the editor does not.
describe('galleryTemplates', () => {
  it('is every site template Start a Site offers, in its order, each once', () => {
    expect(galleryTemplates().map((t) => t.id)).toEqual(SITE_TEMPLATES.map((t) => t.id));
    expect(galleryTemplates().map((t) => t.name)).toEqual(SITE_TEMPLATES.map((t) => t.name));
  });

  it('gives every template its own title and search words, and none for a template that is not there', () => {
    const ids = SITE_TEMPLATES.map((t) => t.id).sort();
    expect(Object.keys(TEMPLATE_TITLES).sort()).toEqual(ids);
    // Search words: the template's own keywords, unless template-copy.ts gives words of its own.
    for (const t of galleryTemplates()) expect(t.words.length, t.id).toBeGreaterThan(0);
    for (const id of Object.keys(TEMPLATE_SEARCH_WORDS)) expect(ids).toContain(id);
    const titles = galleryTemplates().map((t) => t.title);
    expect(new Set(titles).size).toBe(titles.length);
  });

  it('lists each template’s pages, its category and what it is for', () => {
    for (const t of galleryTemplates()) {
      expect(t.pages.length, t.id).toBeGreaterThan(1);
      expect(t.pages[0], t.id).toBe('Home');
      expect(t.categoryId, t.id).toBe(siteTemplateCategoryId(t.category));
      expect(t.label, t.id).not.toBe('');
    }
  });

  it('finds one by its id, and none for an id no template has', () => {
    expect(galleryTemplate('bakery')?.name).toBe('Harbour & Hearth');
    expect(galleryTemplate('wireframe-blog')).toBeUndefined();
  });
});
