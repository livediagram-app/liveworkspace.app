import { describe, expect, it } from 'vitest';
import type { BoxedElement } from './element';
import { svgPieChart } from './svg-render-charts';

const pie = (count: number, over: object = {}) =>
  ({
    id: 'pie-1',
    type: 'shape',
    shape: 'pie-chart',
    x: 10,
    y: 20,
    width: 260,
    height: 220,
    pieSlices: Array.from({ length: count }, (_, i) => ({ label: `Region number ${i}`, value: 5 })),
    ...over,
  }) as unknown as BoxedElement & { type: 'shape' };

// docs/specs/009-elements/pie-chart.md: a key past its strip is cut to it, as the canvas's is.
describe('a chart key in an export', () => {
  it('is cut to its strip when it is taller, below the chart or beside it', () => {
    const below = svgPieChart(pie(14), '#000000');
    expect(below).toContain('<rect x="10" y="169.6" width="260" height="70.4"/></clipPath>');
    expect(below).toMatch(/<g clip-path="url\(#chart-key-pie-1-5\)"><rect/);
    expect(svgPieChart(pie(20, { chartLegendPosition: 'right' }), '#000000')).toContain(
      '<clipPath id="chart-key-pie-1-5">',
    );
  });

  it('is drawn as it was when it fits', () => {
    expect(svgPieChart(pie(3), '#000000')).not.toContain('clip');
  });
});
