import { describe, expect, it } from 'vitest';
import { barMarks } from './chart-marks';
import { barCategoryLabels, highlightedMark } from './chart-values';

// docs/specs/009-elements/pie-chart.md "The highlighted mark leads" (Work Tracker 1733): a chart that picks out one mark
// in the theme's colour, every other in a colour of its own, names that mark in bold.
describe('the highlighted mark', () => {
  const slate = '#8a98ac';
  it('is the only mark of three or more left the theme’s colour', () => {
    expect(
      highlightedMark([
        { label: 'A', value: 1 },
        { label: 'B', value: 2, color: slate },
        { label: 'C', value: 3, color: slate },
      ]),
    ).toBe(0);
    expect(
      highlightedMark([
        { label: 'A', value: 1 },
        { label: 'B', value: 2 },
        { label: 'C', value: 3, color: slate },
      ]),
    ).toBe(-1);
    expect(
      highlightedMark([
        { label: 'A', value: 1 },
        { label: 'B', value: 2, color: slate },
      ]),
    ).toBe(-1);
  });

  it('names the highlighted bar in bold and the rest in the axis’s own weight', () => {
    const data = [
      { label: 'Leeds', value: 26 },
      { label: 'York', value: 31, color: slate },
      { label: 'Hull', value: 34, color: slate },
    ];
    const box = { x: 0, y: 0, w: 400, h: 240 };
    const labels = barCategoryLabels(barMarks(box, data, true), data, true, 12);
    expect(labels.map((l) => !!l.strong)).toEqual([true, false, false]);
  });
});
