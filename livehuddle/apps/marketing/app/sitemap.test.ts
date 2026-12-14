import { describe, expect, it } from 'vitest';

import { TEMPLATE_PAGES } from '@/lib/template-pages';

import sitemap from './sitemap';

describe('sitemap', () => {
  it('lists the licences page as a low-priority transparency page', () => {
    const entry = sitemap().find((e) => e.url === 'https://www.livehuddle.app/licences');
    expect(entry).toMatchObject({ changeFrequency: 'monthly', priority: 0.2 });
  });
});

describe('sitemap: no Build with AI', () => {
  it('leaves /ai out, since livehuddle has no MCP server (docs/specs/002-project-scope/not-in-livehuddle.md)', () => {
    expect(sitemap().some((e) => e.url.endsWith('/ai'))).toBe(false);
  });
});

describe('sitemap: Community', () => {
  it('lists the gallery, without a trailing slash (docs/specs/025-community/community.md)', () => {
    const entry = sitemap().find((e) => e.url === 'https://www.livehuddle.app/community');
    expect(entry).toMatchObject({ changeFrequency: 'daily', priority: 0.6 });
  });
});

describe('sitemap: Templates', () => {
  // docs/specs/019-marketing/marketing-site.md "Template pages": the hub and one page per listed template.
  it('lists the template hub', () => {
    const entry = sitemap().find((e) => e.url === 'https://www.livehuddle.app/templates');
    expect(entry).toMatchObject({ changeFrequency: 'weekly', priority: 0.8 });
  });

  it('lists every template page', () => {
    const urls = new Set(sitemap().map((e) => e.url));
    expect(TEMPLATE_PAGES.length).toBeGreaterThan(0);
    for (const page of TEMPLATE_PAGES)
      expect(urls).toContain(`https://www.livehuddle.app/templates/${page.kind}`);
  });
});
