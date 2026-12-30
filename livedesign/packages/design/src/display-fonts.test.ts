import { describe, expect, it } from 'vitest';
import {} from '@liveworkspace/model-core/fonts';
import { DISPLAY_FONT_CATEGORIES, DISPLAY_FONTS } from './display-fonts';
import { ELEMENT_FIELD_VALUES, fieldValueIssue } from './element-field-values';
import { displayFontById, FONT_IDS, FONTS, isDisplayFont } from './fonts';

// docs/specs/004-interface-design/fonts.md "The display library", docs/specs/007-editor/logo-pages.md "Display faces".
describe('the display library', () => {
  it('sorts by category, in the picker’s order, then by label', () => {
    const order = DISPLAY_FONT_CATEGORIES.map((c) => c.id);
    const keys = DISPLAY_FONTS.map(
      (f) => [order.indexOf(f.category), f.label.toLowerCase()] as const,
    );
    for (const [cat] of keys) expect(cat).toBeGreaterThanOrEqual(0);
    const sorted = [...keys].sort((a, b) => a[0] - b[0] || a[1].localeCompare(b[1]));
    expect(keys).toEqual(sorted);
    for (const c of order) expect(DISPLAY_FONTS.some((f) => f.category === c)).toBe(true);
  });
});

describe('livedesign’s font helpers', () => {
  it('tells a display face from one of the eleven', () => {
    expect(isDisplayFont('pacifico')).toBe(true);
    expect(isDisplayFont('inter')).toBe(false);
    expect(isDisplayFont(undefined)).toBe(false);
    expect(displayFontById('pacifico')?.label).toBe('Pacifico');
    expect(displayFontById('inter')).toBeUndefined();
    expect(displayFontById(null)).toBeUndefined();
  });
});

describe('a font an agent writes', () => {
  it('may be a display face; anything else is refused naming every face', () => {
    expect(ELEMENT_FIELD_VALUES.font).toBe(FONT_IDS);
    expect(FONT_IDS.slice(0, FONTS.length)).toEqual(FONTS.map((f) => f.id));
    expect(fieldValueIssue('font', 'great-vibes')).toBeNull();
    expect(fieldValueIssue('font', undefined)).toBeNull();
    expect(fieldValueIssue('font', null)).toBeNull();
    expect(fieldValueIssue('font', 'Lobster')).toMatch(
      /^font "Lobster" is not one of inter, .*, lobster,/,
    );
  });

  it('leaves every other field to the shared check', () => {
    expect(ELEMENT_FIELD_VALUES.textSize).toEqual(['sm', 'md', 'lg', 'scale']);
    expect(fieldValueIssue('textSize', 'xl')).toMatch(/^textSize "xl" is not one of/);
    expect(fieldValueIssue('textSize', 'md')).toBeNull();
  });
});
