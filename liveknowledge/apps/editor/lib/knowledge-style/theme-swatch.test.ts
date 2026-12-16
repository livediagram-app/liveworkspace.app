// A theme's colour chip (docs/specs/030-knowledgebase/welcome-wizard.md "Step 1, Theme"): every listed theme has one
// of its own, Lime and Olive are told apart, a theme of many colours is a six-hue wheel, and the CSS that draws it.
import { describe, expect, it } from 'vitest';
import { LISTED_THEMES } from './knowledge-looks';
import { THEME_SWATCH_BACKGROUND, swatchBackground, themeSwatch } from './theme-swatch';

describe('themeSwatch', () => {
  it('gives every listed theme a chip of its own', () => {
    const backgrounds = LISTED_THEMES.map((id) => THEME_SWATCH_BACKGROUND.get(id));
    expect(backgrounds.every(Boolean)).toBe(true);
    expect(new Set(backgrounds).size).toBe(LISTED_THEMES.length);
  });

  it('draws Lime in the product lime, apart from Olive', () => {
    expect(themeSwatch('brand')).toEqual({ kind: 'split', tint: '#ecfccb', accent: '#84cc16' });
    expect(themeSwatch('olive')).toEqual({ kind: 'split', tint: '#ecfccb', accent: '#4d7c0f' });
  });

  it('splits a one-hue theme into its tint and its accent', () => {
    expect(themeSwatch('ocean')).toEqual({ kind: 'split', tint: '#cffafe', accent: '#0e7490' });
  });

  it('wheels a theme of many colours through its six hues', () => {
    const rainbow = themeSwatch('rainbow');
    expect(rainbow.kind).toBe('wheel');
    expect(rainbow.kind === 'wheel' && rainbow.hues).toEqual([
      '#dc2626',
      '#ea580c',
      '#ca8a04',
      '#16a34a',
      '#2563eb',
      '#9333ea',
    ]);
  });

  it('falls back to a quiet slate chip for a theme it does not know', () => {
    expect(themeSwatch('retired-theme')).toEqual({
      kind: 'split',
      tint: '#f1f5f9',
      accent: '#64748b',
    });
  });
});

describe('swatchBackground', () => {
  it('draws a split as a hard 135deg gradient', () => {
    expect(swatchBackground({ kind: 'split', tint: '#fff', accent: '#000' })).toBe(
      'linear-gradient(135deg, #fff 0 50%, #000 50% 100%)',
    );
  });

  it('draws a wheel as equal conic slices', () => {
    expect(swatchBackground({ kind: 'wheel', hues: ['#f00', '#0f0', '#00f'] })).toBe(
      'conic-gradient(#f00 0deg 120deg, #0f0 120deg 240deg, #00f 240deg 360deg)',
    );
  });
});
