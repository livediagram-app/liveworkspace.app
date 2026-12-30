import { describe, expect, it } from 'vitest';
import { ELEMENT_FIELD_NAMES, isElementFieldName } from './element-fields';

// This product's own fields in the shared table (@liveworkspace/document-model/element-fields, whose tests hold it).
describe('the fields only these elements have', () => {
  it('are listed beside the ones they go with, and no field twice', () => {
    const after = (names: readonly string[], field: string) => names[names.indexOf(field) - 1];
    const { shape, text, table } = ELEMENT_FIELD_NAMES;
    expect(after(shape, 'container')).toBe('shape');
    expect(after(shape, 'progressHidePercent')).toBe('progressAnimRepeat');
    expect(after(shape, 'chartAxisFromData')).toBe('chartAxis');
    expect(after(text, 'backdrop')).toBe('shadow');
    expect(after(table, 'tableRules')).toBe('highlightColumn');
    for (const names of Object.values(ELEMENT_FIELD_NAMES))
      expect(new Set(names).size).toBe(names.length);
  });

  it('are fields of their own type alone', () => {
    expect(isElementFieldName('shape', 'container')).toBe(true);
    expect(isElementFieldName('text', 'container')).toBe(false);
    expect(isElementFieldName('sticky', 'fillColor')).toBe(true);
  });
});
