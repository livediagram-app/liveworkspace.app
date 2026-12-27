import { describe, expect, it } from 'vitest';
import { contrastRatio } from './colour-math';
import type { Element } from './element';
import { recolourElementsForTheme } from './theme-graph';
import { THEMES } from './themes';

// A template's words on a fill of its own (docs/specs/011-theme/multicolour-themes.md "Where it applies").
const box = (el: Record<string, unknown>) =>
  ({ x: 0, y: 0, width: 100, height: 40, ...el }) as unknown as Element;
const NIGHT = '#1e1b4b';
const band = box({
  id: 'band',
  type: 'shape',
  shape: 'square',
  fillColor: NIGHT,
  strokeColor: NIGHT,
  themeLockFill: true,
  width: 400,
  height: 400,
});
const title = box({
  id: 'title',
  type: 'text',
  label: 'Night Market',
  textColor: '#ffffff',
  x: 20,
  y: 20,
});
const glyph = box({
  id: 'glyph',
  type: 'shape',
  shape: 'icon',
  label: '',
  strokeColor: '#fcd34d',
  x: 20,
  y: 80,
  width: 30,
  height: 30,
});
const ink = (els: Element[], id: string, field: 'textColor' | 'strokeColor') =>
  (els.find((e) => e.id === id) as unknown as Record<string, string | undefined>)[field];

describe('a scaffold painted with a theme', () => {
  it('keeps its words and glyphs readable on a fill of its own, under every theme', () => {
    for (const theme of THEMES) {
      const els = recolourElementsForTheme([band, title, glyph], theme);
      expect(
        contrastRatio(ink(els, 'title', 'textColor')!, NIGHT),
        theme.id,
      ).toBeGreaterThanOrEqual(4.5);
      expect(
        contrastRatio(ink(els, 'glyph', 'strokeColor')!, NIGHT),
        theme.id,
      ).toBeGreaterThanOrEqual(3);
    }
  });

  it('keeps a label written on its own locked fill readable', () => {
    const pill = { ...band, id: 'pill', label: 'JAN', textColor: '#ffffff' } as unknown as Element;
    for (const theme of THEMES) {
      const [out] = recolourElementsForTheme([pill], theme);
      expect(
        contrastRatio(ink([out!], 'pill', 'textColor')!, NIGHT),
        theme.id,
      ).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('still paints the words that do not sit on a locked fill, or that read in the theme ink', () => {
    const sand = THEMES.find((t) => t.elementText)!;
    const away = { ...title, x: 900 } as Element;
    const pale = { ...band, fillColor: '#ffffff' } as unknown as Element;
    const painted = recolourElementsForTheme([away], sand);
    expect(ink(recolourElementsForTheme([band, away], sand), 'title', 'textColor')).toBe(
      ink(painted, 'title', 'textColor'),
    );
    expect(ink(recolourElementsForTheme([pale, title], sand), 'title', 'textColor')).toBe(
      ink(painted, 'title', 'textColor'),
    );
  });
});
