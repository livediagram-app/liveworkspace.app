import { describe, expect, it } from 'vitest';
import { createShape } from '@liveworkspace/design-model/shape-factory';
import type { ShapeElement } from './index';
import { svgSankey } from '@liveworkspace/element-model/svg-render-sankey';
import { isValidElement } from './element-union';
import { normaliseElement } from './element-normalise';

const budget = (patch: Partial<ShapeElement> = {}): ShapeElement => ({
  ...createShape('sankey', 10, 20),
  id: 'sk1',
  ...patch,
});

describe('validation and agent input', () => {
  it('reads d3-style source / target and text amounts from an agent', () => {
    const el = normaliseElement({
      ...budget(),
      sankeyFlows: [{ source: '  Coal ', target: 'Power', amount: '1,200' }],
      sankeyLinkColor: 'rainbow',
      sankeyUnit: '  TWh  ',
    }) as ShapeElement;
    expect(el.sankeyFlows).toEqual([{ from: 'Coal', to: 'Power', value: 1200 }]);
    expect(el.sankeyLinkColor).toBeUndefined();
    expect(el.sankeyUnit).toBe('TWh');
    expect(isValidElement(el)).toBe(true);
  });
});

// docs/specs/009-elements/sankey.md "Leftovers".
describe('leftovers', () => {
  const kept = [
    { from: 'Income', to: 'Budget', value: 1000 },
    { from: 'Budget', to: 'Rent', value: 500 },
    { from: 'Budget', to: 'Food', value: 300 },
  ];

  it('exports the leftover band, and validates and normalises the options', () => {
    expect(svgSankey(budget({ sankeyFlows: kept }), '#000')).toContain('Leftover');
    expect(svgSankey(budget({ sankeyFlows: kept, sankeyLeftover: 'hide' }), '#000')).not.toContain(
      'Leftover',
    );
    expect(isValidElement(budget({ sankeyLeftover: 'show', sankeyLeftoverName: 'Spare' }))).toBe(
      true,
    );
    expect(isValidElement(budget({ sankeyLeftover: 'maybe' as never }))).toBe(false);
    expect(isValidElement(budget({ sankeyLeftoverName: 'x'.repeat(61) }))).toBe(false);
    const n = normaliseElement({
      ...budget(),
      sankeyLeftover: 'maybe',
      sankeyLeftoverName: '  ',
    }) as ShapeElement;
    expect(n.sankeyLeftover).toBeUndefined();
    expect(n.sankeyLeftoverName).toBeUndefined();
  });
});
