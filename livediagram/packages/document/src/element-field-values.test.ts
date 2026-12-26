import { describe, expect, it } from 'vitest';
import { ELEMENT_FIELD_VALUES, fieldValueIssue, fieldValueMeant } from './element-field-values';
import { bpmnSymbolMeant } from './bpmn';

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

  it('checks the diagram-building kinds’ closed fields', () => {
    expect(ELEMENT_FIELD_VALUES.chipLook).toContain('solid');
    expect(fieldValueIssue('cardMedia', 'tile')).toBeNull();
    expect(fieldValueIssue('boundaryStyle', 'dashed')).toMatch(/tab, inset, c4/);
    expect(fieldValueIssue('pyramidVariant', 'funnel')).toBeNull();
    expect(fieldValueIssue('attachAt', 'middle')).not.toBeNull();
    expect(fieldValueIssue('accentEdge', 'right')).toMatch(/left, top, bottom/);
    expect(fieldValueIssue('stackDirection', 'grid')).toBeNull();
    expect(fieldValueIssue('stackAlign', 'middle')).toMatch(/start, center, end/);
    expect(fieldValueIssue('mindLook', 'avatar')).toMatch(/person/);
  });
});

// docs/specs/009-elements/bpmn.md "Values written another way": run b07 sent a gateway's bpmn as "exclusive".
describe('a BPMN gateway written another way', () => {
  it('names the symbol it means', () => {
    expect(fieldValueIssue('bpmn', 'exclusive')).toMatch(/; it is written "gateway-exclusive"$/);
    expect(fieldValueMeant('bpmn', 'XOR')).toBe('gateway-exclusive');
    expect(fieldValueMeant('bpmn', 'parallel-gateway')).toBe('gateway-parallel');
    expect(fieldValueMeant('bpmn', 'or')).toBe('gateway-inclusive');
    expect(fieldValueMeant('bpmn', 'event-based')).toBe('gateway-event');
    expect(fieldValueMeant('bpmn', 'Complex gateway')).toBe('gateway-complex');
    expect(bpmnSymbolMeant('event gateway')).toBe('gateway-event');
  });

  it('names nothing for another value or field', () => {
    expect(bpmnSymbolMeant('event')).toBeUndefined();
    expect(fieldValueMeant('bpmn', 'wavy')).toBeNull();
    expect(fieldValueMeant('bpmn', 3)).toBeNull();
    expect(fieldValueMeant('textSize', 'xor')).toBeNull();
    expect(fieldValueIssue('bpmn', 'wavy')).not.toContain('written');
  });
});

// docs/specs/024-agents/edit-operations.md "Closed vocabularies": a box's border weight and padding are named, an
// arrow's stroke is px.
describe('border weight and padding', () => {
  it('refuses a name off the list, and a number on a box, naming what it takes', () => {
    expect(fieldValueIssue('strokeWidth', 'heavy', 'shape')).toBe(
      'strokeWidth "heavy" is not one of none, thin, medium, thick, extra-thick',
    );
    expect(fieldValueIssue('strokeWidth', 3, 'shape')).toMatch(/is not one of none, thin/);
    expect(fieldValueIssue('padding', 'xl', 'shape')).toBe(
      'padding "xl" is not one of none, sm, md, lg',
    );
    expect(fieldValueIssue('padding', 12)).toMatch(/none, sm, md, lg/);
    expect(fieldValueIssue('strokeWidth', 'thick', 'shape')).toBeNull();
    expect(fieldValueIssue('padding', 'none', 'text')).toBeNull();
  });

  it("takes px on an arrow, and says so of a box's name there", () => {
    expect(fieldValueIssue('strokeWidth', 3, 'arrow')).toBeNull();
    expect(fieldValueIssue('strokeWidth', 'thick', 'arrow')).toBe(
      'strokeWidth "thick" is not a number of px on an arrow (1 is thin, 2 is medium, 4 is thick, 7 is extra-thick)',
    );
  });
});
