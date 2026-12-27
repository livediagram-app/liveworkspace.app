import { describe, expect, it } from 'vitest';
import { barMarks } from './chart-marks';
import { barCategoryLabels, barValueLabels, highlightedMark } from './chart-values';
import { glyphWidth } from './glyph-width';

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

// docs/specs/009-elements/pie-chart.md "Show Values": a bar chart's numbers fit the chart, clear of its names.
describe('a bar chart’s numbers', () => {
  const box = { x: 0, y: 0, w: 260, h: 150 };
  const px = 12;
  const laidOut = (data: { label: string; value: number }[], axis: boolean) => {
    const marks = barMarks(box, data, true, 0, 0, axis, 11, px);
    return {
      marks,
      numbers: barValueLabels(marks, data, true, px),
      names: barCategoryLabels(marks, data, true, 11),
    };
  };

  it('end inside the chart, where its edge would cut them', () => {
    const { numbers } = laidOut(
      [
        { label: 'North', value: 120_000 },
        { label: 'South', value: 90_000 },
      ],
      false,
    );
    for (const n of numbers) expect(n.x + glyphWidth(n.text, px)).toBeLessThanOrEqual(box.w);
  });

  it('stand clear of the names when a bar runs below zero, axis or not', () => {
    const data = [
      { label: 'North', value: 50 },
      { label: 'South', value: -50 },
    ];
    for (const axis of [false, true]) {
      const { numbers, names } = laidOut(data, axis);
      const south = numbers[1]!;
      expect(south.anchor).toBe('end');
      expect(south.x - glyphWidth(south.text, px)).toBeGreaterThan(names[1]!.x);
      expect(names[1]!.text).toBe('South');
    }
  });

  it('take no room while they are off', () => {
    const data = [{ label: 'A', value: 5 }];
    expect(barMarks(box, data, true, 0, 0, false, 11, 0)).toEqual(
      barMarks(box, data, true, 0, 0, false, 11),
    );
  });
});
