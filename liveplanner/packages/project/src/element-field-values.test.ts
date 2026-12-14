import { describe, expect, it } from 'vitest';
import { ELEMENT_FIELD_VALUES, fieldValueIssue } from './element-field-values';

describe('fieldValueIssue', () => {
  it('passes a value on its list, an absent value and a field with no list', () => {
    expect(fieldValueIssue('textSize', 'lg')).toBeNull();
    expect(fieldValueIssue('textSize', undefined)).toBeNull();
    expect(fieldValueIssue('label', 'anything')).toBeNull();
  });

  it('refuses a value off its list, naming what the field takes', () => {
    expect(fieldValueIssue('textSize', 'xl')).toBe('textSize "xl" is not one of sm, md, lg, scale');
  });

  it('passes a pixel text size, as a Step number stores one', () => {
    expect(fieldValueIssue('textSize', 14)).toBeNull();
    expect(fieldValueIssue('textSize', Number.NaN)).not.toBeNull();
    expect(fieldValueIssue('borderRadius', 4)).not.toBeNull();
  });

  it('checks the accent edge’s closed set', () => {
    expect(fieldValueIssue('accentEdge', 'right')).toMatch(/left, top, bottom/);
  });

  // docs/specs/009-elements/retired-kinds.md: the diagram kinds' fields are no field of liveplanner.
  it('names none of the retired kinds’ fields', () => {
    for (const field of [
      'chipLook',
      'cardMedia',
      'boundaryStyle',
      'pyramidVariant',
      'attachAt',
      'mindLook',
    ])
      expect(ELEMENT_FIELD_VALUES, field).not.toHaveProperty(field);
  });
});
