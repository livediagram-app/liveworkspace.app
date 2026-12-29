// A header's logo left of its name (docs/specs/030-site/section-library.md "A header's logo sits left of its name").
import { describe, expect, it } from 'vitest';
import { renderSectionHtml, walkNodes, type SiteNode } from '@livesites/design/site';
import { blankSite } from './site-template';
import { SECTION_VARIANTS, buildSection, extractContent, swapLayout } from './index';
import { SLOTS } from './section-kit';

const LOGO = '/api/images/logo-1?d=site-1';
const brandOf = (root: SiteNode) =>
  [...walkNodes(root)].find((n) => n.name === SLOTS.brand && n.type === 'link');

describe('header logo', () => {
  const headers = SECTION_VARIANTS.filter((v) => v.kind === 'header');

  it('every header variant draws the logo on its brand, and none without one', () => {
    for (const v of headers) {
      const withLogo = buildSection(v.id, { brand: 'Acme', logo: { src: LOGO } });
      expect(brandOf(withLogo.root)?.props.src, v.id).toBe(LOGO);
      const without = buildSection(v.id, { brand: 'Acme' });
      expect(brandOf(without.root)?.props.src, v.id).toBeUndefined();
    }
  });

  it('reads the logo back as content', () => {
    const s = buildSection('header.classic', { brand: 'Acme', logo: { src: LOGO } });
    expect(extractContent(s.root).logo).toEqual({ src: LOGO });
  });

  it('Swap Layout keeps the logo through every header layout', () => {
    let s = {
      ...buildSection('header.classic', { brand: 'Acme', logo: { src: LOGO } }),
      pageId: '@header',
    };
    for (let i = 0; i < headers.length; i++) {
      s = swapLayout(s)!;
      expect(brandOf(s.root)?.props.src, s.variant).toBe(LOGO);
    }
  });

  it('draws the logo inside the home link, before the name, decorative', () => {
    const site = blankSite();
    const s = {
      ...buildSection('header.classic', { brand: 'Acme', logo: { src: LOGO } }),
      pageId: '@header',
    };
    const html = renderSectionHtml(site, s);
    expect(html).toMatch(
      /<a [^>]*class="ls-link ls-plain ls-has-logo[^"]*"[^>]*href="\/"><img src="\/api\/images\/logo-1\?d=site-1" alt="" aria-hidden="true" class="ls-logo"[^>]*>Acme<\/a>/,
    );
    const plain = renderSectionHtml(site, {
      ...buildSection('header.classic', { brand: 'Acme' }),
      pageId: '@header',
    });
    expect(plain).not.toContain('ls-logo');
    expect(plain).not.toContain('ls-has-logo');
  });
});
