// A box's background fill (docs/specs/030-site/site-model.md "Sections and nodes"): a colour, gradient, design or
// pattern in the theme's roles, read defensively and drawn in CSS alone.
import { describe, expect, it } from 'vitest';
import {
  defaultSiteTheme,
  fillDecls,
  groundOf,
  nodeDecls,
  parseProps,
  renderSitePage,
  type SiteBackground,
  type SiteNode,
} from './index';

const decls = (b: SiteBackground) => {
  const out: Record<string, string> = {};
  fillDecls(b, out);
  return out;
};

describe('background fills', () => {
  it('reads a colour as before, and each fill with its parts checked', () => {
    expect(parseProps({ background: { token: 'surface' } }).background).toEqual({
      token: 'surface',
    });
    expect(
      parseProps({
        background: {
          kind: 'gradient',
          from: { token: 'accent' },
          to: { hex: '#FFF' },
          angle: 400,
          moving: true,
        },
      }).background,
    ).toEqual({
      kind: 'gradient',
      from: { token: 'accent' },
      to: { hex: '#ffffff' },
      angle: 40,
      moving: true,
    });
    expect(parseProps({ background: { kind: 'gradient', from: { token: 'accent' } } })).toEqual({});
    expect(
      parseProps({ background: { kind: 'design', design: 'aurora', moving: 'yes' } }).background,
    ).toEqual({
      kind: 'design',
      design: 'aurora',
    });
    // A design livedocuments' catalogue holds but a section is not offered (a page frame), or none at all, drops.
    expect(parseProps({ background: { kind: 'design', design: 'offset-border' } })).toEqual({});
    expect(parseProps({ background: { kind: 'design', design: 'plaid' } })).toEqual({});
    expect(
      parseProps({ background: { kind: 'pattern', pattern: 'grid', ink: { token: 'muted' } } })
        .background,
    ).toEqual({
      kind: 'pattern',
      pattern: 'grid',
      ink: { token: 'muted' },
    });
    expect(parseProps({ background: { kind: 'picture' } })).toEqual({});
  });

  it("reads a design from before the catalogue was shared as its equal, and keeps the catalogue's settings", () => {
    // Mesh became livedocuments' Soft Mesh; Aurora kept its id.
    expect(parseProps({ background: { kind: 'design', design: 'mesh', moving: true } })).toEqual({
      background: { kind: 'design', design: 'soft-mesh', moving: true },
    });
    expect(parseProps({ background: { kind: 'design', design: 'aurora' } })).toEqual({
      background: { kind: 'design', design: 'aurora' },
    });
    expect(
      parseProps({
        background: { kind: 'design', design: 'waves', variant: 'top', intensity: 0.456 },
      }).background,
    ).toEqual({ kind: 'design', design: 'waves', variant: 'top', intensity: 0.46 });
    // A style the design has not, a strength out of range, and moving for a design that never moves all drop.
    expect(
      parseProps({
        background: { kind: 'design', design: 'grid', variant: 'top', intensity: 4, moving: true },
      }).background,
    ).toEqual({ kind: 'design', design: 'grid' });
  });

  it('draws each in the theme colours', () => {
    expect(decls({ token: 'surface' })).toEqual({ background: 'var(--ls-surface)' });
    expect(
      decls({ kind: 'gradient', from: { token: 'surface' }, to: { token: 'background' } }),
    ).toEqual({
      background: 'linear-gradient(160deg,var(--ls-surface),var(--ls-background))',
    });
    // A design names its picture's custom property (site-designs.ts), over the page's colour.
    expect(decls({ kind: 'design', design: 'soft-mesh' }).background).toMatch(
      /^var\(--ls-dz-[a-z0-9]+,none\) center\/cover no-repeat,var\(--ls-background\)$/,
    );
    expect(decls({ kind: 'pattern', pattern: 'dots' })).toMatchObject({
      background: 'var(--ls-background)',
      '--ls-pat-ink': 'color-mix(in srgb,var(--ls-text) 14%,transparent)',
      '--ls-pat-size': '22px 22px',
    });
  });

  it('draws a pattern as a smoothed picture mask, so it still shows seen small (the editor zoomed out)', () => {
    // A hard-stopped CSS gradient of 1px falls between the pixels when the canvas is scaled down; a mask picture is
    // drawn at the size shown with its edges smoothed.
    for (const pattern of ['dots', 'grid', 'lines'] as const) {
      const d = decls({ kind: 'pattern', pattern, ink: { token: 'accent' } });
      expect(d.background).not.toMatch(/gradient/);
      expect(d['--ls-pat']).toMatch(/^url\("data:image\/svg\+xml,%3Csvg /);
      expect(d['--ls-pat']!.slice(5, -2)).not.toMatch(/[<>#"]/);
      expect(d['--ls-pat-ink']).toBe('var(--ls-accent)');
      expect(d['--ls-pat-c']).toBe('""');
    }
    const site = {
      v: 1 as const,
      settings: { name: 'S', language: 'en-GB' },
      theme: defaultSiteTheme(),
      pages: [{ id: 'home', route: '/', title: 'Home' }],
      sections: [],
    };
    const { css } = renderSitePage(site, 'home');
    // Every box resets it, so a box inside a patterned one draws none of its own.
    expect(css).toContain('.ls-site :is(.ls-sec,.ls-stack){--ls-pat-c:none;');
    expect(css).toContain(
      '.ls-site :is(.ls-sec,.ls-stack)::before{content:var(--ls-pat-c);position:absolute;inset:0;z-index:-1',
    );
    expect(css).toContain('mask:var(--ls-pat) 0 0/var(--ls-pat-size)');
  });

  it('moves a moving gradient by a slow CSS sweep, only where motion is allowed', () => {
    expect(
      decls({
        kind: 'gradient',
        from: { token: 'surface' },
        to: { token: 'accent' },
        moving: true,
      }),
    ).toMatchObject({
      'background-size': '200% 200%',
      '--ls-fill-anim': 'ls-fill-flow',
    });
    // A moving design moves its own layers in its picture instead (site-designs.test.ts).
    expect(decls({ kind: 'design', design: 'aurora', moving: true })).not.toHaveProperty(
      '--ls-fill-anim',
    );
    const site = {
      v: 1 as const,
      settings: { name: 'S', language: 'en-GB' },
      theme: defaultSiteTheme(),
      pages: [{ id: 'home', route: '/', title: 'Home' }],
      sections: [],
    };
    const { css } = renderSitePage(site, 'home');
    expect(css).toContain(
      '@media (prefers-reduced-motion: no-preference){.ls-site :is(.ls-sec,.ls-stack){animation:var(--ls-fill-anim,none) 24s',
    );
    const still = renderSitePage({ ...site, theme: { ...site.theme, motion: 'none' } }, 'home').css;
    expect(still).not.toContain('ls-fill-flow');
  });

  it('reads a fill in the text colour as a dark band, so its accent shows', () => {
    expect(groundOf({ kind: 'gradient', from: { token: 'text' }, to: { token: 'muted' } })).toEqual(
      { token: 'text' },
    );
    const band: SiteNode = {
      id: 'r',
      type: 'section',
      props: { background: { kind: 'gradient', from: { token: 'text' }, to: { token: 'muted' } } },
    };
    expect(nodeDecls(band, 'desktop')['--ls-accent']).toBe('var(--ls-band-accent)');
  });
});
