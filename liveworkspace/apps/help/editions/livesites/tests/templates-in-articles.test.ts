import { describe, expect, it } from 'vitest';
import { readScoped } from '@/lib/testing/scoped-articles';
import { SITE_TEMPLATE_CATEGORIES, SITE_TEMPLATES } from '@livesites/templates/site';

// Start a Site lists the site templates by category. A list of names is exactly the kind of prose that rots: adding
// a template is a change in packages/templates, and nothing about that change makes anyone open the help centre. So
// the catalogue is pinned to the article here.
//
// It asserts PRESENCE, not order or wording: a template's name has to appear somewhere on the page, and every
// category with it. How the page arranges them is editorial.
const ARTICLE = 'getting-started/start-a-site/page.mdx';

describe('Start a Site lists the real site templates', () => {
  const page = readScoped(ARTICLE);

  it('reads a real catalogue (guard against this test going blind)', () => {
    expect(SITE_TEMPLATES.length).toBeGreaterThan(3);
    expect(SITE_TEMPLATE_CATEGORIES.length).toBeGreaterThan(1);
  });

  it('names every template', () => {
    const missing = SITE_TEMPLATES.filter((t) => !page.includes(t.name)).map((t) => t.name);
    expect(missing).toEqual([]);
  });

  it('names every category', () => {
    const missing = SITE_TEMPLATE_CATEGORIES.filter((c) => !page.includes(c));
    expect(missing).toEqual([]);
  });
});
