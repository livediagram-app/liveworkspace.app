import { describe, expect, it } from 'vitest';
import type { Element, ShapeElement } from '@livedocuments/document';
import { kit } from './page-layout-kit';
import { CHART_CONTEXT, chartHighlight, chartTextPx } from './layout-chart-kit';
import { DATA_SLIDE_LAYOUTS } from './slide-layouts-data';

// docs/specs/007-editor/pages-mode.md "Slide layouts", Data (Work Tracker 1733): charts are real chart elements, the
// mark the headline is about in the theme's chart colour and the rest in the context slate, their text sized for the
// room, and every part inside the slide's box on a 16:9 and a 4:3 slide.
const WIDE = { x: 76, y: 76, width: 1768, height: 928, bleed: 76 };
const CLASSIC = { x: 76, y: 76, width: 1288, height: 928, bleed: 76 };

const charts = (els: Element[]) =>
  els.filter(
    (el): el is ShapeElement =>
      el.type === 'shape' &&
      (el.shape === 'bar-chart' || el.shape === 'line-chart' || el.shape === 'pie-chart'),
  );

describe('the Data slides’ chart parts', () => {
  it('highlights one mark: it keeps the theme’s colour, the rest take the context slate', () => {
    const data = chartHighlight(
      [
        ['A', 1],
        ['B', 2],
        ['C', 3],
      ],
      1,
    );
    expect(data).toEqual([
      { label: 'A', value: 1, color: CHART_CONTEXT },
      { label: 'B', value: 2 },
      { label: 'C', value: 3, color: CHART_CONTEXT },
    ]);
  });

  it('steps a share’s smaller parts through the slates it is given, in turn', () => {
    const data = chartHighlight(
      [
        ['A', 4],
        ['B', 3],
        ['C', 2],
        ['D', 1],
      ],
      0,
      ['#111111', '#222222'],
    );
    expect(data.map((d) => d.color)).toEqual([undefined, '#111111', '#222222', '#111111']);
  });

  it('sizes a chart’s text for the room: larger charts store a smaller size, held to what a chart stores', () => {
    const k = kit(WIDE);
    const small = chartTextPx(k, 300, 200, 3);
    const big = chartTextPx(k, 1200, 900, 3);
    expect(big).toBeLessThan(small);
    // A small chart's size is the exact px of its labels (under the 240 px base it does not grow).
    expect(chartTextPx(k, 200, 200, 3)).toBe(Math.round((k.u * 3) / 0.8));
    expect(chartTextPx(k, 200, 200, 100)).toBe(48);
    expect(chartTextPx(k, 4000, 4000, 0.1)).toBe(6);
  });
});

describe('each Data slide', () => {
  for (const layout of DATA_SLIDE_LAYOUTS) {
    for (const [name, box] of [
      ['16:9', WIDE],
      ['4:3', CLASSIC],
    ] as const) {
      it(`${layout.id} on a ${name} slide keeps every part inside its box`, () => {
        for (const el of layout.build(box)) {
          if (!('width' in el)) continue;
          expect(el.x, el.id).toBeGreaterThanOrEqual(box.x - 1);
          expect(el.y, el.id).toBeGreaterThanOrEqual(box.y - 1);
          expect(el.x + el.width, el.id).toBeLessThanOrEqual(box.x + box.width + 1);
          expect(el.y + el.height, el.id).toBeLessThanOrEqual(box.y + box.height + 1);
        }
      });
    }

    it(`${layout.id}: each chart is a real chart, its text sized and one mark in the theme’s colour`, () => {
      for (const chart of charts(layout.build(WIDE))) {
        expect(typeof chart.textSize, chart.id).toBe('number');
        if (chart.pieSlices) {
          expect(chart.pieSlices.filter((s) => s.color === undefined)).toHaveLength(1);
        }
        if (chart.lineSeries) {
          expect(chart.lineSeries.filter((s) => s.color === undefined)).toHaveLength(1);
        }
      }
    });
  }

  it('the charts are the ones the spec names', () => {
    const kinds = DATA_SLIDE_LAYOUTS.flatMap((l) =>
      charts(l.build(WIDE)).map(
        (c) => `${l.id}:${c.shape}${c.chartVariant ? `/${c.chartVariant}` : ''}`,
      ),
    );
    expect(kinds).toEqual([
      'slide-chart-headline:bar-chart',
      'slide-trend-benchmark:line-chart',
      'slide-ranked-bars:bar-chart/horizontal',
      'slide-share-of-total:pie-chart/doughnut',
    ]);
  });

  it('marks the goal that is behind with the solid accent pill, the rest tinted', () => {
    const els = DATA_SLIDE_LAYOUTS.find((l) => l.id === 'slide-goal-scorecard')!.build(WIDE);
    const pills = els.filter(
      (el): el is ShapeElement =>
        el.type === 'shape' && (el.label === 'On track' || el.label === 'Behind'),
    );
    expect(pills.map((p) => [p.label, p.colorPreset])).toEqual([
      ['On track', 'soft'],
      ['On track', 'soft'],
      ['On track', 'soft'],
      ['Behind', 'bold'],
    ]);
    const bars = els.filter((el) => el.type === 'shape' && el.shape === 'progress-bar');
    expect(bars.map((b) => (b as ShapeElement).progress)).toEqual([80, 63, 96, 75]);
    // The figure and the target beside each bar say how far: the bar draws no percentage of its own.
    expect(bars.every((b) => (b as ShapeElement).progressHidePercent === true)).toBe(true);
  });

  // Work Tracker 1733 rework: the trend's axis runs over its data, its key under it; the table reads as rows.
  it('runs the trend’s axis over its data, and draws the table of figures as rows', () => {
    const trend = DATA_SLIDE_LAYOUTS.find((l) => l.id === 'slide-trend-benchmark')!.build(WIDE);
    const line = trend.find(
      (el) => el.type === 'shape' && el.shape === 'line-chart',
    ) as ShapeElement;
    expect(line.chartAxisFromData).toBe(true);
    expect(line.chartLegendPosition).toBe('bottom');
    expect(trend.some((el) => el.type === 'text' && el.label === '−1.4 pts')).toBe(true);
    const table = DATA_SLIDE_LAYOUTS.find((l) => l.id === 'slide-figures-table')!
      .build(WIDE)
      .find((el) => el.type === 'table')!;
    if (table.type !== 'table') throw new Error('no table');
    expect(table.tableRules).toBe('rows');
    expect(table.headerFill).toBe('transparent');
    expect(table.padding).toBe('lg');
    const bold = (r: number, c: number) => table.cellStyles?.[r]?.[c]?.bold === true;
    expect([1, 2, 3, 4].every((r) => bold(r, 2))).toBe(true);
    expect(bold(4, 4)).toBe(true);
    expect(bold(1, 4)).toBe(false);
  });
});
