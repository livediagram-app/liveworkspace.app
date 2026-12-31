import { describeThemes } from '@liveworkspace/editor-suites/themes-suite';
import type { ArrowElement, ShapeElement } from '@liveplanner/project';
import { describe, expect, it } from 'vitest';
import { createPinnedArrow, createShape } from '@liveplanner/project';
import {
  THEMES,
  deriveNewBoxedColours,
  getTheme,
  recolourElementForTheme,
  recolourElementsForTheme,
  resetArrowsToTheme,
  resetThemeElement,
  resetThemeElementsToTheme,
  resolveTheme,
  rederiveColorPresetForTheme,
  shapeColorPresets,
  switchThemeElement,
  switchThemeElements,
  tableColorPresets,
  type ThemeDefinition,
} from './themes';

describeThemes({
  createPinnedArrow,
  createShape,
  THEMES,
  deriveNewBoxedColours,
  getTheme,
  recolourElementForTheme,
  recolourElementsForTheme,
  resetThemeElement,
  resetThemeElementsToTheme,
  resolveTheme,
  rederiveColorPresetForTheme,
  switchThemeElement,
  switchThemeElements,
});

describe('THEMES catalogue', () => {
  // docs/specs/019-marketing/marketing-site.md cites the scheme count directly in its
  // copy. If the catalogue drifts from this the spec stops being
  // accurate. The extras include the multicolour themes from docs/specs/011-theme/multicolour-themes.md.
  // Mirrors the equivalent assertions in templates.test.ts.
  // 24: Charcoal merged into Default, and Autumn and Jewel retired (docs/specs/011-theme/light-and-dark.md); 25 with
  // Teal, brought over from liveplanner's board style presets; 30 with the six board themes
  // (docs/specs/011-theme/multicolour-themes.md "Board themes").
  // The seasonal themes (docs/specs/011-theme/canvas-and-theme-dialog.md "Seasonal looks") are the seasonal looks'
  // own, never offered in a picker, so the catalogue's counts are of the year-round themes.
  const yearRound = THEMES.filter((t) => !t.seasonal);
  it('lists exactly 30 year-round themes (matches docs/specs/019-marketing/marketing-site.md)', () => {
    expect(yearRound).toHaveLength(30);
  });
  it('splits cleanly into 12 default + 18 extra (retained as catalogue metadata)', () => {
    const defaults = yearRound.filter((t) => !t.extra);
    const extras = yearRound.filter((t) => t.extra);
    expect(defaults).toHaveLength(12);
    expect(extras).toHaveLength(18);
  });
});

// UML is retired here, though livediagram keeps it (docs/specs/011-theme/retired-schemes.md "UML").
describe('the retired UML theme', () => {
  it('is in no picker, and the editor resolves no theme from its id', () => {
    expect(THEMES.map((t) => t.id)).not.toContain('uml');
    expect(resolveTheme('uml')).toBeUndefined();
  });
});

describe('colour-preset re-derivation across themes (docs/specs/010-palette/style-presets.md)', () => {
  it('re-derives a bound shape to the matching preset of the new theme', () => {
    const slate = getTheme('slate');
    const midnight = getTheme('midnight');
    const slateBold = shapeColorPresets(slate).find((p) => p.id === 'bold')!;
    const midnightBold = shapeColorPresets(midnight).find((p) => p.id === 'bold')!;

    const shape = {
      ...createShape('square', 0, 0),
      colorPreset: 'bold',
      fillColor: slateBold.fill,
      strokeColor: slateBold.stroke,
      textColor: slateBold.text,
    };

    const [out] = switchThemeElements([shape], slate, midnight) as Array<typeof shape>;
    expect(out!.fillColor).toBe(midnightBold.fill);
    expect(out!.strokeColor).toBe(midnightBold.stroke);
    expect(out!.textColor).toBe(midnightBold.text);
    // The binding survives so the next theme change re-derives again.
    expect(out!.colorPreset).toBe('bold');
  });
  it('leaves a shape with no colour-preset binding to the normal preserve-customs walk', () => {
    const slate = getTheme('slate');
    const midnight = getTheme('midnight');
    // A hand-picked colour with NO colorPreset is preserved, not re-derived.
    const shape = { ...createShape('square', 0, 0), fillColor: '#abcdef' };
    const [out] = switchThemeElements([shape], slate, midnight) as Array<typeof shape>;
    expect(out!.fillColor).toBe('#abcdef');
  });
});

describe('table-preset re-derivation across themes (docs/specs/010-palette/style-presets.md)', () => {
  // The bug this covers: a table preset writes resolved colours, so before the
  // binding existed every one of them read as a hand-picked custom and the
  // table kept the OLD theme's header band while the shapes around it moved.
  const slate = getTheme('slate');
  const midnight = getTheme('midnight');
  const here = tableColorPresets(slate).find((p) => p.id === 'table-banded')!;
  const there = tableColorPresets(midnight).find((p) => p.id === 'table-banded')!;
  const painted = () => ({
    id: 't1',
    type: 'table' as const,
    x: 0,
    y: 0,
    width: 300,
    height: 120,
    cells: [['a']],
    fillColor: here.fill,
    strokeColor: here.stroke,
    textColor: here.text,
    headerFill: here.headerFill,
    headerTextColor: here.headerText,
    zebra: here.zebra,
    tablePreset: 'table-banded',
  });

  it('re-derives a bound table to the matching look of the new theme', () => {
    const [out] = switchThemeElements([painted()], slate, midnight) as Array<
      ReturnType<typeof painted>
    >;
    expect(out!.headerFill).toBe(there.headerFill);
    expect(out!.headerTextColor).toBe(there.headerText);
    expect(out!.strokeColor).toBe(there.stroke);
    expect(out!.tablePreset).toBe('table-banded');
  });

  it('leaves a hand-coloured table to the normal preserve-customs walk', () => {
    const custom = { ...painted(), tablePreset: undefined, headerFill: '#abcdef' };
    const [out] = switchThemeElements([custom], slate, midnight) as Array<typeof custom>;
    expect(out!.headerFill).toBe('#abcdef');
  });
});

describe('resolveTheme (distinguishes unknown from the default)', () => {
  it('treats a retired custom id as unknown, and getTheme paints it as Default', () => {
    // Custom themes are gone (docs/specs/011-theme/retired-schemes.md "Custom themes"): a stray id resolves to
    // nothing, never throws, and getTheme falls back to the Default scheme.
    expect(resolveTheme('custom:7d1c7a4e')).toBeUndefined();
    expect(getTheme('custom:7d1c7a4e').id).toBe('brand');
  });
});

describe('resetArrowsToTheme (docs/specs/011-theme/canvas-and-theme-dialog.md: arrows always track the theme)', () => {
  const theme: ThemeDefinition = {
    id: 'slate',
    label: 'Slate',
    backgroundColor: '#f1f5f9',
    backgroundPattern: 'grid',
    patternColor: '#cbd5e1',
    elementFill: '#e2e8f0',
    elementStroke: '#475569',
    elementText: '#0f172a',
  };

  it('overwrites a hand-coloured arrow stroke with the theme stroke', () => {
    const arrow: ArrowElement = {
      id: 'a',
      type: 'arrow',
      from: { kind: 'free', x: 0, y: 0 },
      to: { kind: 'free', x: 10, y: 10 },
      strokeColor: '#ff00ff', // user override
    };
    const [out] = resetArrowsToTheme([arrow], theme) as ArrowElement[];
    expect(out!.strokeColor).toBe(theme.elementStroke);
  });

  it('leaves non-arrow elements untouched, including their custom colours', () => {
    const shape: ShapeElement = {
      id: 's',
      type: 'shape',
      shape: 'square',
      x: 0,
      y: 0,
      width: 100,
      height: 50,
      fillColor: '#ff00ff',
      strokeColor: '#00ff00',
      textColor: '#0000ff',
    };
    const [out] = resetArrowsToTheme([shape], theme) as ShapeElement[];
    expect(out).toBe(shape); // referentially unchanged
  });
});

describe('multi-colour (rainbow) themes', () => {
  // Rainbow, Pastel and Tropical, then the six board themes straight after (docs/specs/011-theme/multicolour-themes.md
  // "Board themes"), so the multi-colour themes sit together in the picker.
  it('ships nine year-round palette themes (all extra), side by side', () => {
    const palettes = THEMES.filter((t) => !!t.palette && !t.seasonal);
    expect(palettes.map((t) => t.id)).toEqual([
      'rainbow',
      'pastel',
      'tropical',
      'office',
      'earth',
      'gemstone',
      'harbour',
      'sorbet',
      'nightfall',
    ]);
    const first = THEMES.indexOf(palettes[0]!);
    expect(THEMES.slice(first, first + palettes.length)).toEqual(palettes);
    for (const t of palettes) {
      expect(t.extra).toBe(true);
      expect(t.palette && t.palette.length).toBeGreaterThan(0);
      expect(t.rootColor).toBeTruthy();
    }
  });
});
