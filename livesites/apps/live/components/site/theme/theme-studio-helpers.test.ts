import { describe, expect, it } from 'vitest';
import {
  palettePasses,
  SCALE_MAX,
  SCALE_MIN,
  SITE_FONTS,
  THEME_PRESETS,
  type SiteTheme,
} from '@livesites/design/site';
import {
  applyPreset,
  biggestHeading,
  cardInView,
  editColour,
  editType,
  fontColumns,
  fontsByCategory,
  pickedHex,
  presetInUse,
  ratioText,
  scaleWord,
  setCapitals,
  setDarkMode,
  smallSize,
  takeName,
  toggleLock,
} from './theme-studio-helpers';

const brutal = THEME_PRESETS.find((p) => p.id === 'brutal') ?? THEME_PRESETS[1]!;
const warm = THEME_PRESETS[0]!;
const base: SiteTheme = warm.theme;

describe('theme edits', () => {
  it('a small edit clears the preset ring', () => {
    expect(presetInUse(base)).toBe(warm.id);
    const t = editType(base, { baseSize: 18 });
    expect(t.type.baseSize).toBe(18);
    expect(t.preset).toBeUndefined();
    expect(presetInUse(t)).toBeNull();
    expect(editColour(base, 'accent', '#ABCDEF').palette.accent).toBe('#abcdef');
  });

  it('capitals switch on and off', () => {
    const on = setCapitals(base, true);
    expect(on.type.headingUpper).toBe(true);
    expect('headingUpper' in setCapitals(on, false).type).toBe(false);
  });

  it('a lock toggles without clearing the ring', () => {
    const locked = toggleLock(base, 'text');
    expect(locked.locks).toEqual(['text']);
    expect(locked.preset).toBe(base.preset);
    expect(toggleLock(locked, 'text').locks).toBeUndefined();
  });
});

describe('applyPreset', () => {
  it('applies the whole preset and rings it', () => {
    const t = applyPreset(base, brutal);
    expect(t.type).toEqual(brutal.theme.type);
    expect(t.palette).toEqual(brutal.theme.palette);
    expect(t.shape).toBe(brutal.theme.shape);
    expect(presetInUse(t)).toBe(brutal.id);
  });

  it('keeps locked roles and still passes contrast', () => {
    const locked: SiteTheme = { ...base, locks: ['background'] };
    const t = applyPreset(locked, brutal);
    expect(t.palette.background).toBe(base.palette.background);
    expect(t.locks).toEqual(['background']);
    expect(palettePasses(t.palette)).toBe(true);
  });
});

describe('labels and small sums', () => {
  it('names the heading sizes in thirds', () => {
    expect(scaleWord(SCALE_MIN)).toBe('Gentle');
    expect(scaleWord(1.26)).toBe('Balanced');
    expect(scaleWord(SCALE_MAX)).toBe('Bold');
  });

  it('groups every font once, Serif first', () => {
    const groups = fontsByCategory();
    expect(groups.map((g) => g.label)).toEqual([
      'Serif',
      'Sans',
      'Condensed',
      'Rounded and Display',
      'Mono',
    ]);
    const offered = SITE_FONTS.filter((f) => !f.retired);
    expect(groups.flatMap((g) => g.fonts)).toHaveLength(offered.length);
    expect(fontColumns('heading').map((c) => c.length)).toEqual([1, 1, 3]);
  });

  it('says what the biggest heading comes to, never past the most', () => {
    expect(biggestHeading(editType(base, { scale: SCALE_MAX, baseSize: 20 }))).toBe(
      'Biggest heading: 64 px on a desktop, 40 px on a phone.',
    );
  });

  it('offers the Body picker the text faces alone, Serif then Sans', () => {
    const groups = fontsByCategory('body');
    expect(groups.map((g) => g.label)).toEqual(
      fontColumns('body')
        .flat()
        .map((g) => g.label),
    );
    const faces = groups.flatMap((g) => g.fonts);
    expect(faces.every((f) => f.text)).toBe(true);
    expect(faces.map((f) => f.id)).not.toContain('bebas-neue');
    expect(faces.map((f) => f.id)).not.toContain('cormorant-garamond');
  });

  it('names a take by its preset, else its place', () => {
    expect(takeName(brutal.theme, 0)).toBe(brutal.label);
    const { preset: _p, ...plain } = brutal.theme;
    expect(takeName(plain, 2)).toBe('Take 3');
  });

  it('reads picked colours and ratios', () => {
    expect(pickedHex('#A0B1C2')).toBe('#a0b1c2');
    expect(pickedHex('red')).toBeNull();
    expect(ratioText(4.48)).toBe('4.4:1');
  });

  it('draws a picture small and finds the card in view', () => {
    expect(smallSize(1280, 640)).toEqual({ width: 64, height: 32 });
    expect(smallSize(10, 20)).toEqual({ width: 10, height: 20 });
    expect(smallSize(4000, 10)).toEqual({ width: 64, height: 1 });
    expect(cardInView(0, 252, 6)).toBe(0);
    expect(cardInView(260, 252, 6)).toBe(1);
    expect(cardInView(9999, 252, 6)).toBe(5);
  });
});

describe('Dark Mode for Visitors', () => {
  const warm = THEME_PRESETS.find((p) => p.id === 'warm-craft')!;
  it('sets and clears the mode, leaving the look alone', () => {
    const on = setDarkMode(warm.theme, 'system');
    expect(on.darkMode).toBe('system');
    expect(on.palette).toBe(warm.theme.palette);
    expect('darkMode' in setDarkMode(on, 'off')).toBe(false);
  });
  it('keeps the mode through a preset and drops a dark pair a colour edit outdates', () => {
    const on = setDarkMode(applyPreset(warm.theme, warm), 'always');
    expect(on.dark).toBeDefined();
    const other = THEME_PRESETS.find((p) => p.id !== 'warm-craft')!;
    expect(applyPreset(on, other).darkMode).toBe('always');
    expect(editColour(on, 'accent', '#112233').dark).toBeUndefined();
    // Locked colours make another palette: never the preset's own pair, one whose accent words read.
    expect(applyPreset({ ...on, locks: ['accent'] }, warm).dark).not.toEqual(warm.theme.dark);
  });
});
