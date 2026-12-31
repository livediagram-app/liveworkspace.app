// The Bar header on a dark palette (docs/specs/030-site/section-library.md "Header"): its band in the text colour is
// the theme's surface wherever the palette drawn is dark, never a light strip over a dark page.
import { describe, expect, it } from 'vitest';
import {
  defaultSiteTheme,
  headerBandCss,
  renderSectionHtml,
  siteSharedCss,
  type Site,
  type SiteSection,
  type SiteTheme,
} from './index';

const band = (kind: SiteSection['kind']): Site => ({
  v: 1,
  settings: { name: 'Quarry & Lane', language: 'en-GB' },
  theme: defaultSiteTheme(),
  pages: [{ id: 'home', route: '/', title: 'Home' }],
  sections: [
    {
      id: 'h',
      pageId: 'home',
      kind,
      root: { id: 'r', type: 'section', props: { background: { token: 'text' } }, children: [] },
    },
  ],
});
const html = (s: Site) => renderSectionHtml(s, s.sections[0]!, { pageId: 'home' });
const withMode = (mode: SiteTheme['darkMode']): SiteTheme => ({
  ...defaultSiteTheme(),
  darkMode: mode,
});

describe('the Bar header on a dark palette', () => {
  it('marks a header band in the text colour, and only a header', () => {
    expect(html(band('header'))).toContain('ls-hd-band');
    expect(html(band('cta'))).not.toContain('ls-hd-band');
    const plain = band('header');
    plain.sections[0]!.root.props = {};
    expect(html(plain)).not.toContain('ls-hd-band');
  });

  it('draws it in the surface under the dark palette, the accent the page’s again', () => {
    const rule = headerBandCss(withMode('always'));
    expect(rule).toBe(
      'html .ls-site .ls-hd-band{background:var(--ls-surface);color:var(--ls-text);--ls-accent:inherit;--ls-accent-ink:inherit;--ls-at:inherit;--ls-atl:inherit}',
    );
    expect(headerBandCss(withMode('system'))).toMatch(
      /^@media \(prefers-color-scheme: dark\)\{html \.ls-site \.ls-hd-band\{/,
    );
    // The editor's frames under Preview Dark.
    expect(headerBandCss(withMode('off'), { editor: true })).toMatch(
      /^\.ls-site\.ls-dark \.ls-hd-band\{/,
    );
    // A published page with no dark mode keeps the band as it is.
    expect(headerBandCss(withMode('off'))).toBe('');
  });

  it('always draws it in the surface for a theme whose own palette is dark', () => {
    const t = defaultSiteTheme();
    const dark: SiteTheme = {
      ...t,
      palette: { ...t.palette, background: '#0b0f19', text: '#f1f5f9' },
    };
    expect(headerBandCss(dark)).toMatch(/^\.ls-site \.ls-hd-band\{background:var\(--ls-surface\)/);
    expect(siteSharedCss({ theme: dark }, { motion: false })).toContain('.ls-hd-band{');
  });
});
