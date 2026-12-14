import { describe, expect, it } from 'vitest';
import { colorWash, mixHex } from '@liveworkspace/model-core/color-wash';
import { chipColours, INK_RING_ALPHA } from './chip';
import { contrastRatio } from './colour-math';
import { DARK_INK } from './element-colours';

// badge.md "The accent's text reads on its chip".
describe('a badge whose text is its accent', () => {
  const dark = { accent: DARK_INK.stroke, surface: DARK_INK.fill, ink: DARK_INK.text };
  it('reads at 4.5:1 on a dark page with the Default colours (Outline and Tinted)', () => {
    const outline = chipColours('outline', dark);
    expect(contrastRatio(DARK_INK.stroke, DARK_INK.fill)).toBeLessThan(4.5);
    expect(contrastRatio(outline.text, outline.fill)).toBeGreaterThanOrEqual(4.5);
    expect(outline.border).toBe(DARK_INK.stroke);
    const tinted = chipColours('tinted', dark);
    const ground = mixHex(DARK_INK.stroke, DARK_INK.fill, 0.15);
    expect(contrastRatio(tinted.text, ground)).toBeGreaterThanOrEqual(4.5);
  });
  it('deepens a pale accent on a light chip, and keeps one that already reads', () => {
    const sky = chipColours('outline', { accent: '#0ea5e9', surface: '#ffffff', ink: '#0f172a' });
    expect(contrastRatio(sky.text, '#ffffff')).toBeGreaterThanOrEqual(4.5);
    const navy = chipColours('outline', { accent: '#1e3a8a', surface: '#ffffff', ink: '#0f172a' });
    expect(navy.text).toBe('#1e3a8a');
  });
  it('keeps the accent on a chip with no surface of its own', () => {
    const bare = chipColours('outline', { accent: '#64748b', surface: 'transparent', ink: '#fff' });
    expect(bare.text).toBe('#64748b');
  });
});

// badge.md "Ink stays a dark chip on dark paper, ringed".
describe('an Ink chip', () => {
  it('is a dark disc with a light number on a light page, no ring', () => {
    const c = chipColours('ink', { accent: '#2563eb', surface: '#ffffff', ink: '#0f172a' });
    expect(c).toMatchObject({ fill: '#0f172a', text: '#ffffff', border: null });
  });

  it('stays dark on a dark page and wears a ring of the ink so the disc shows', () => {
    const c = chipColours('ink', {
      accent: DARK_INK.stroke,
      surface: DARK_INK.fill,
      ink: DARK_INK.text,
    });
    expect(c.fill).toBe(DARK_INK.fill);
    expect(c.text).toBe(DARK_INK.text);
    expect(c.border).toBe(colorWash(DARK_INK.text, INK_RING_ALPHA));
  });
});
