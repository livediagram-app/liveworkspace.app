import { describe, expect, it } from 'vitest';
import { axisScale } from './chart-axis';
import { barMarks, lineMarks } from './chart-marks';
import { shortNumber } from './chart-values';

// docs/specs/009-elements/pie-chart.md "Show Axis", "Below zero on a column or bar chart", in every product.

describe('axisScale', () => {
  it('reads a fine step to its own decimals, so no two ticks read the same, and no -0', () => {
    expect(axisScale(-0.03, 0.05).ticks.map((t) => t.text)).toEqual([
      '-0.04',
      '-0.02',
      '0',
      '0.02',
      '0.04',
      '0.06',
    ]);
    expect(axisScale(0, 0.3).ticks.map((t) => t.text)).toEqual(['0', '0.1', '0.2', '0.3']);
  });

  it('tells ticks past 10,000 apart over a narrow range (Axis from the data)', () => {
    const texts = (lo: number, hi: number) => axisScale(lo, hi, true).ticks.map((t) => t.text);
    expect(texts(12_010, 12_090)).toEqual(['12k', '12.02k', '12.04k', '12.06k', '12.08k', '12.1k']);
    for (const [lo, hi] of [
      [9_980, 10_060],
      [1_234_000, 1_234_900],
    ] as const)
      expect(new Set(texts(lo, hi)).size).toBe(texts(lo, hi).length);
    // From zero, as before.
    expect(axisScale(0, 20_000).ticks.map((t) => t.text)).toEqual([
      '0',
      '5,000',
      '10k',
      '15k',
      '20k',
    ]);
  });

  // A line chart's Axis From the Data over values a rounding apart (a sheet's 0.1 + 0.2 beside 0.3) walked a step too
  // small to move them, and never returned: the tab hung. Values too large for one to move them drew at NaN.
  it('widens a range finer than its numbers, rather than hanging or drawing NaN', () => {
    for (const [lo, hi] of [
      [0.3, 0.1 + 0.2],
      [1e16, 1e16],
      [1e16, 1e16 + 2],
    ] as const) {
      const s = axisScale(lo, hi, true);
      expect(s.max).toBeGreaterThan(s.min);
      expect(s.ticks.length).toBeGreaterThan(1);
      expect(s.ticks.length).toBeLessThan(8);
      expect(s.ticks.every((t) => Number.isFinite(t.value))).toBe(true);
    }
  });

  it('draws a flat line of huge values at a real place, axis or not', () => {
    const area = { x: 0, y: 0, w: 300, h: 200 };
    for (const showAxis of [false, true]) {
      const m = lineMarks(
        area,
        ['a', 'b'],
        [{ name: 's', values: [1e16, 1e16] }],
        'line',
        0,
        0,
        showAxis,
        9,
        true,
      );
      expect(m.points[0]!.every((p) => Number.isFinite(p.y))).toBe(true);
    }
  });
});

describe('shortNumber', () => {
  it('reads a value rounding to nothing as 0, never -0, and takes the decimals it is asked for', () => {
    expect(shortNumber(-0.04)).toBe('0');
    expect(shortNumber(-0.06)).toBe('-0.1');
    expect(shortNumber(0.025, 2)).toBe('0.03');
  });
});

describe('barMarks', () => {
  const area = { x: 0, y: 0, w: 300, h: 200 };

  it('draws a value that is not a number as zero, on the baseline', () => {
    const marks = barMarks(
      area,
      [
        { label: 'a', value: 10 },
        { label: 'b', value: Number.NaN },
      ],
      false,
    );
    expect(marks.bars[1]!.h).toBe(0);
    expect(marks.bars[1]!.y).toBe(marks.baseline.y1);
    expect(Number.isFinite(marks.bars[0]!.h)).toBe(true);
  });

  it('hangs a negative column below a zero baseline, its names under the plot foot', () => {
    const marks = barMarks(
      area,
      [
        { label: 'up', value: 10 },
        { label: 'down', value: -5 },
      ],
      false,
    );
    const [up, down] = marks.bars;
    expect(up!.y + up!.h).toBeCloseTo(marks.baseline.y1);
    expect(down!.y).toBeCloseTo(marks.baseline.y1);
    expect(marks.floor).toBeGreaterThan(marks.baseline.y1);
  });
});
