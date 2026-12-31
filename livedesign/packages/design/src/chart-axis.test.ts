import { describe, expect, it } from 'vitest';
import { normaliseElement } from './element-normalise';

// docs/specs/009-elements/pie-chart.md "Show Axis", "A second axis".

describe('a series axis read in', () => {
  it('keeps "right" and drops anything else', () => {
    const el = normaliseElement({
      id: 'c',
      type: 'shape',
      shape: 'line-chart',
      x: 0,
      y: 0,
      width: 10,
      height: 10,
      lineSeries: [
        { name: 'a', values: [1], axis: 'right' },
        { name: 'b', values: [2], axis: 'left' },
      ],
    }) as { lineSeries: { axis?: string }[] };
    expect(el.lineSeries.map((s) => s.axis)).toEqual(['right', undefined]);
  });
});
