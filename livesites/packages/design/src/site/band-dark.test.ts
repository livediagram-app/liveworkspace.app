// A band in the text colour under the dark palette (docs/specs/030-site/theme-studio.md "Dark Mode for Visitors"): on
// a light theme it stays a dark band with light words, its text and background colours swapped to the dark palette's
// surface and text, never a near-white slab on a dark page.
import { describe, expect, it } from 'vitest';
import {
  bandDarkCss,
  darkPalette,
  defaultSiteTheme,
  renderSectionHtml,
  type Site,
  type SiteNode,
  type SiteSection,
  type SiteTheme,
} from './index';

const inText = { background: { token: 'text' as const } };
const site = (kind: SiteSection['kind'], root: SiteNode): Site => ({
  v: 1,
  settings: { name: 'Fieldwork', language: 'en-GB' },
  theme: defaultSiteTheme(),
  pages: [{ id: 'home', route: '/', title: 'Home' }],
  sections: [{ id: 's', pageId: 'home', kind, root }],
});
const html = (s: Site) => renderSectionHtml(s, s.sections[0]!, { pageId: 'home' });
const withMode = (mode: SiteTheme['darkMode']): SiteTheme => ({
  ...defaultSiteTheme(),
  darkMode: mode,
});

describe('a band in the text colour on a dark palette', () => {
  it('marks a section or a block painted in the text colour, never a header (it has its own rule)', () => {
    expect(html(site('hero', { id: 'r', type: 'section', props: inText, children: [] }))).toContain(
      'ls-band',
    );
    const card = site('cta', {
      id: 'r',
      type: 'section',
      props: {},
      children: [{ id: 'c', type: 'stack', props: inText, children: [] }],
    });
    expect(html(card)).toMatch(/class="[^"]*ls-stack[^"]*ls-band/);
    expect(
      html(site('header', { id: 'r', type: 'section', props: inText, children: [] })),
    ).not.toMatch(/ls-band(?!-)/);
    expect(html(site('hero', { id: 'r', type: 'section', props: {}, children: [] }))).not.toContain(
      'ls-band',
    );
  });

  it('swaps its colours to the dark palette’s surface and text wherever that palette is drawn', () => {
    const theme = withMode('always');
    const d = darkPalette(theme);
    const rule = bandDarkCss(theme);
    expect(rule.startsWith('html .ls-site .ls-band{')).toBe(true);
    expect(rule).toContain(`--ls-text:${d.surface}`);
    expect(rule).toContain(`--ls-background:${d.text}`);
    expect(bandDarkCss(withMode('system'))).toMatch(
      /^@media \(prefers-color-scheme: dark\)\{html \.ls-site \.ls-band\{/,
    );
    expect(bandDarkCss(withMode('off'), { editor: true })).toMatch(
      /^\.ls-site\.ls-dark \.ls-band\{/,
    );
    expect(bandDarkCss(withMode('off'))).toBe('');
  });

  it('leaves the bands of a theme whose own palette is dark as they are', () => {
    const t = withMode('always');
    const dark: SiteTheme = { ...t, palette: { ...darkPalette(t) } };
    expect(bandDarkCss(dark)).toBe('');
  });
});
