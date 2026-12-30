// Accent words on a design background (docs/specs/030-site/site-model.md): the accent only where it stands 4.5:1
// against the design's colours over the page, else the text or background colour that reads better; buttons keep it.
import { describe, expect, it } from 'vitest';
import { contrastRatio, mix } from './colour';
import { designAccent, designCss, designPaletteOf } from './site-designs';
import { THEME_PRESETS } from './presets';
import { baseCss, nodeDecls } from './render-css';
import { darkPalette } from './theme';
import type { SiteNode } from './types';

const theme = THEME_PRESETS[0]!.theme;
const over = (base: string, c: string) => mix(base, c, 0.85);

describe('designAccent', () => {
  it('drops an accent that melts into a design of its own colours for the ink that reads 4.5:1 there', () => {
    for (const p of [theme.palette, darkPalette(theme)]) {
      const palette = designPaletteOf(p);
      const ink = designAccent(palette);
      expect(ink).not.toBe(palette.a);
      expect([palette.ink, palette.base]).toContain(ink);
      for (const c of [palette.a, palette.b, palette.c]) {
        expect(contrastRatio(ink, over(palette.base, c))).toBeGreaterThan(
          contrastRatio(palette.a, over(palette.base, c)),
        );
      }
    }
  });

  it('keeps an accent that stands 4.5:1 against everything the design lays down', () => {
    // A palette whose design is all but the page colour (an accent far from it is never drawn this pale in a real
    // theme, which is why accent words over a design read in the text colour): the rule itself.
    const palette = {
      a: '#1a1a1a',
      b: '#ffffff',
      c: '#ffffff',
      ink: '#333333',
      base: '#ffffff',
      dark: false,
    };
    expect(designAccent({ ...palette, a: '#1a1a1a' })).toBe('#333333');
    expect(
      designAccent({ ...palette, base: '#000000', ink: '#eeeeee', b: '#000000', c: '#000000' }),
    ).toBe('#eeeeee');
  });

  it('is written with the page’s designs; accent words and links read it, buttons keep the accent', () => {
    const css = designCss(theme, [{ kind: 'design', design: 'soft-mesh' }]);
    expect(css).toContain(`--ls-design-accent:${designAccent(designPaletteOf(theme.palette))}`);
    const base = baseCss({ motion: false });
    expect(base).toContain('.ls-link{color:var(--ls-at)');
    expect(base).toContain('.ls-btn-primary{background:var(--ls-accent)');
    const box = {
      id: 'b',
      type: 'stack',
      props: { background: { kind: 'design', design: 'soft-mesh' } },
    } as unknown as SiteNode;
    expect(nodeDecls(box, 'desktop')['--ls-at']).toBe('var(--ls-design-accent,var(--ls-accent))');
    const eyebrow = {
      id: 'e',
      type: 'text',
      props: { color: { token: 'accent' } },
    } as unknown as SiteNode;
    expect(nodeDecls(eyebrow, 'desktop').color).toBe('var(--ls-at)');
  });
});
