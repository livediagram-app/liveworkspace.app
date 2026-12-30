// Shuffle draws genuinely new looks (docs/specs/030-site/theme-studio.md "Shuffle and Remix"; Thomas, 2026-12-20:
// "shuffle is meant to randomise the presets, not fixed all the time"): many presses give many different themes,
// none the look it started from, every palette passing contrast. Seeds are given, never Math.random.
import { describe, expect, it } from 'vitest';
import { THEME_PRESETS } from './presets';
import { palettePasses } from './contrast';
import { shuffleTheme } from './shuffle';

const start = THEME_PRESETS[0]!.theme;

describe('Shuffle', () => {
  it('gives a different look on every press, mostly off the presets, each passing contrast', () => {
    const looks = Array.from({ length: 60 }, (_, i) => shuffleTheme(start, {}, 1000 + i * 7919));
    const keys = new Set(looks.map((t) => JSON.stringify([t.palette, t.type, t.shape])));
    expect(keys.size).toBe(looks.length);
    for (const t of looks) {
      expect(JSON.stringify(t)).not.toBe(JSON.stringify(start));
      expect(palettePasses(t.palette)).toBe(true);
      expect(t.type.scale).toBeGreaterThanOrEqual(1.25);
      expect(t.type.scale).toBeLessThanOrEqual(1.7);
    }
    const presetBackgrounds = new Set(THEME_PRESETS.map((p) => p.theme.palette.background));
    const onPreset = looks.filter((t) => presetBackgrounds.has(t.palette.background)).length;
    expect(onPreset).toBeLessThan(looks.length / 3);
  });

  it('is the same draw for the same seed, so an undo and a peer see one look', () => {
    expect(shuffleTheme(start, {}, 42)).toEqual(shuffleTheme(start, {}, 42));
  });
});
