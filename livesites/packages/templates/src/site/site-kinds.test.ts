import { describe, expect, it } from 'vitest';
import { siteKindIds, siteKindOf, withArticle } from './site-kinds';
import { siteTemplateCategoryId } from './site-template';
import { SITE_TEMPLATES } from './sites';

// The plain names and categories the Automations templates are suggested by, held to the site templates themselves.
describe('what kind of site a template makes', () => {
  it('is known for every template, in its own category', () => {
    expect(siteKindIds().sort()).toEqual(SITE_TEMPLATES.map((t) => t.id).sort());
    for (const t of SITE_TEMPLATES)
      expect(siteKindOf(t.id)!.kind, t.id).toBe(siteTemplateCategoryId(t.category));
  });

  it('is nothing for a blank site or one since gone', () => {
    for (const id of [undefined, 'blank', 'gone', 'constructor']) expect(siteKindOf(id)).toBeNull();
  });

  it('reads with the right a or an', () => {
    expect(withArticle('Bakery')).toBe('a Bakery');
    expect(withArticle('Estate Agent')).toBe('an Estate Agent');
  });
});
