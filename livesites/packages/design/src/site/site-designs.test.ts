// A section's Design background (docs/specs/030-site/site-model.md "Sections and nodes", "Rendering"): livedocuments'
// page designs that suit a website section, drawn in the theme's colours as pictures in the site's stylesheet, light
// and dark, wide and a phone's, still and moving.
import { describe, expect, it } from 'vitest';
import { PAGE_DESIGN_IDS } from '@liveworkspace/page-designs';
import {
  defaultSiteTheme,
  designCss,
  designPaletteOf,
  designVar,
  renderSitePage,
  SITE_DESIGN_FAMILIES,
  SITE_DESIGNS,
  SITE_DESIGNS_LEFT_OUT,
  type Site,
  type SiteDesign,
  type SiteTheme,
} from './index';

const siteWith = (designs: readonly SiteDesign[], theme: SiteTheme = defaultSiteTheme()): Site => ({
  v: 1,
  settings: { name: 'S', language: 'en-GB' },
  theme,
  pages: [{ id: 'home', route: '/', title: 'Home' }],
  sections: designs.map((design, i) => ({
    id: `s${i}`,
    pageId: 'home',
    kind: 'features',
    root: {
      id: `r${i}`,
      type: 'section',
      props: { background: { kind: 'design', design } },
      children: [{ id: `t${i}`, type: 'text', props: { text: 'Hello', textStyle: 'h2' } }],
    },
  })),
});

describe('Design backgrounds', () => {
  it('offers every catalogue design that suits a section, leaving out page frames and cards that read as content', () => {
    expect(SITE_DESIGNS.length).toBe(PAGE_DESIGN_IDS.length - SITE_DESIGNS_LEFT_OUT.length);
    expect(SITE_DESIGNS).toContain('soft-mesh');
    expect(SITE_DESIGNS).toContain('aurora');
    for (const id of SITE_DESIGNS_LEFT_OUT) expect(SITE_DESIGNS).not.toContain(id as SiteDesign);
    // The Frames family has nothing left to offer, so the gallery shows no Frames chip.
    expect(SITE_DESIGN_FAMILIES.map((f) => f.id)).not.toContain('frames');
  });

  it('draws in the theme: its accent and two neighbours, its text colour for lines, on its page colour', () => {
    const theme = defaultSiteTheme();
    const p = designPaletteOf(theme.palette);
    expect(p.a).toBe(theme.palette.accent.toLowerCase());
    expect(p.b).not.toBe(p.a);
    expect(p.c).not.toBe(p.a);
    expect(p.ink).toBe(theme.palette.text.toLowerCase());
    expect(p.base).toBe(theme.palette.background.toLowerCase());
  });

  it('renders every included design as a picture in the stylesheet, with nothing inline', () => {
    const page = renderSitePage(siteWith(SITE_DESIGNS), 'home');
    for (const design of SITE_DESIGNS) {
      const prop = designVar({ kind: 'design', design });
      // The section names its property; the root holds the wide picture, a phone's boxes the tall one.
      expect(page.css).toContain(`background:var(${prop},none) center/cover no-repeat`);
      expect(page.css).toMatch(
        new RegExp(`\\.ls-site\\{[^}]*${prop}:url\\("data:image/svg\\+xml,`),
      );
    }
    expect(page.css).toContain(
      '@container ls-page (max-width: 639px){.ls-site :is(.ls-sec,.ls-stack){--ls-dz-',
    );
    // The sections' own markup holds no style, no script and no picture of the design.
    const body = page.html.slice(page.html.indexOf('>') + 1);
    expect(body).not.toMatch(/ style=|<script|data:image\/svg/);
  });

  it('turns dark with the dark palette, and only where it does', () => {
    const fills = [{ kind: 'design' as const, design: 'aurora' as const }];
    const theme = defaultSiteTheme();
    expect(designCss({ ...theme, darkMode: 'off' }, fills)).not.toContain('html .ls-site');
    const system = designCss({ ...theme, darkMode: 'system' }, fills);
    expect(system).toContain('@media (prefers-color-scheme: dark){html .ls-site{--ls-dz-');
    expect(system).toContain(
      '@media (prefers-color-scheme: dark){html .ls-site :is(.ls-sec,.ls-stack){--ls-dz-',
    );
    expect(designCss({ ...theme, darkMode: 'always' }, fills)).toMatch(
      /^html \.ls-site\{|\nhtml \.ls-site\{/,
    );
    // An editor frame previews it under its dark switch, whatever the theme's dark mode.
    expect(designCss({ ...theme, darkMode: 'off' }, fills, { editor: true })).toContain(
      '.ls-site.ls-dark{--ls-dz-',
    );
  });

  it('moves a moving design only where motion is wanted and allowed, still otherwise', () => {
    const theme = defaultSiteTheme();
    const moving = [{ kind: 'design' as const, design: 'aurora' as const, moving: true }];
    const css = designCss(theme, moving, { motion: true });
    const [still, motion] = css.split('@media (prefers-reduced-motion: no-preference)');
    expect(still).not.toContain('%3Canimate');
    expect(motion).toContain('%3CanimateTransform');
    expect(designCss(theme, moving)).not.toContain('prefers-reduced-motion');
    // A design that never moves draws no moving picture, asked or not.
    expect(
      designCss(theme, [{ kind: 'design', design: 'grid', moving: true }], { motion: true }),
    ).not.toContain('prefers-reduced-motion');
    // The published page moves it where the Theme's Motion is on.
    const site = siteWith(['aurora']);
    site.sections[0]!.root.props.background = moving[0];
    expect(renderSitePage(site, 'home').css).toContain('%3CanimateTransform');
    expect(
      renderSitePage({ ...site, theme: { ...site.theme, motion: 'none' } }, 'home').css,
    ).not.toContain('%3CanimateTransform');
  });

  it('shares one picture between every box wearing the same design', () => {
    const css = renderSitePage(siteWith(['bokeh', 'bokeh', 'waves']), 'home').css;
    const wide = css.split('\n').find((l) => l.startsWith('.ls-site{--ls-dz-'))!;
    expect(wide.match(/--ls-dz-[a-z0-9]+:/g)).toHaveLength(2);
  });
});
