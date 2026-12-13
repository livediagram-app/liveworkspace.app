import { describe, expect, it } from 'vitest';
import {
  shrinkTextToBox,
  type Element,
  type ShapeElement,
  type TextElement,
} from '@livedocuments/document';
import { pageLayoutById } from './layout-catalogue';
import { CHART_CONTEXT, chartKeyWidth, doughnutHole } from './layout-chart-kit';
import { PAGE_LAYOUTS } from './page-layouts';
import { SLIDE_LAYOUTS } from './slide-layouts';

// docs/specs/007-editor/pages-mode.md "Layouts", Data infographics (Work Tracker 1744): the page that shows numbers,
// at least six layouts, each a different job, none a slide's; each laid out for a tall page, a square and a landscape
// one, its charts real chart elements with the mark that matters in the theme's colour and the context in the slate.
const DATA = PAGE_LAYOUTS.filter((l) => l.category === 'data');

// Content boxes (the page less its margins) of the shapes an infographic page offers: A4, Letter, a 4:5 post, a story,
// a square and A4 turned landscape.
const BOXES = {
  a4: { x: 56, y: 56, width: 682, height: 1011, bleed: 56 },
  letter: { x: 57, y: 57, width: 702, height: 942, bleed: 57 },
  post: { x: 76, y: 76, width: 929, height: 1199, bleed: 76 },
  story: { x: 76, y: 76, width: 929, height: 1769, bleed: 76 },
  square: { x: 76, y: 76, width: 929, height: 929, bleed: 76 },
  landscape: { x: 56, y: 56, width: 1011, height: 682, bleed: 56 },
};

const texts = (els: Element[]) => els.filter((el): el is TextElement => el.type === 'text');
const shapes = (els: Element[]) => els.filter((el): el is ShapeElement => el.type === 'shape');
const CHARTS = new Set(['bar-chart', 'line-chart', 'pie-chart']);
const charts = (els: Element[]) => shapes(els).filter((el) => CHARTS.has(el.shape));
const accents = (els: Element[]) => shapes(els).filter((el) => el.colorPreset === 'bold');
type Placed = TextElement | ShapeElement;
const overlap = (a: Placed, b: Placed) =>
  Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x) > 2 &&
  Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y) > 2;
const build = (id: string, box: (typeof BOXES)[keyof typeof BOXES] = BOXES.a4) =>
  pageLayoutById(id as never).build(box);

describe('the Data infographic layouts', () => {
  it('show numbers with seven layouts, each a different job, none shared with slides', () => {
    expect(DATA.map((l) => l.id)).toEqual([
      'big-number',
      'chart-story',
      'trend-story',
      'ranking',
      'market-share',
      'pictogram',
      'kpi-dashboard',
    ]);
    expect(new Set(DATA.map((l) => l.label)).size).toBe(DATA.length);
    const slideBuilds = new Set(SLIDE_LAYOUTS.map((l) => l.build));
    for (const l of DATA) expect(slideBuilds.has(l.build), l.id).toBe(false);
  });

  it('say when to use each, when not to and what to fill in, in one tight line', () => {
    for (const l of DATA) {
      expect(l.whenToUse, l.id).toMatch(/\bNot\b/);
      expect(l.whenToUse, l.id).toMatch(/\bFill\b/);
      expect(l.whenToUse.length, l.id).toBeLessThanOrEqual(100);
    }
  });

  it('remove the layouts that scored under 8', () => {
    for (const gone of [
      'key-stats',
      'facts-grid',
      'survey-results',
      'progress-report',
      'stat-mosaic',
    ]) {
      expect(pageLayoutById(gone as never), gone).toBeUndefined();
    }
  });

  for (const [shape, box] of Object.entries(BOXES)) {
    it(`keeps every part inside the page on ${shape}, no words over others, every text fitting its box`, () => {
      for (const l of DATA) {
        const els = l.build(box);
        for (const el of els) {
          if (el.type === 'arrow') continue;
          expect(el.x, `${l.id} ${el.id}`).toBeGreaterThanOrEqual(box.x - 1);
          expect(el.y, `${l.id} ${el.id}`).toBeGreaterThanOrEqual(box.y - 1);
          expect(el.x + el.width, `${l.id} ${el.id}`).toBeLessThanOrEqual(box.x + box.width + 1);
          expect(el.y + el.height, `${l.id} ${el.id}`).toBeLessThanOrEqual(box.y + box.height + 1);
        }
        const ts = texts(els);
        for (const t of ts) expect(shrinkTextToBox(t), `${l.id} "${t.label}"`).toBe(t);
        // No words over each other, nor over a chart or a table (a doughnut's hole holds its share by design).
        const solid = [...ts, ...charts(els).filter((c) => c.chartVariant !== 'doughnut')];
        for (let i = 0; i < solid.length; i += 1) {
          for (let j = i + 1; j < solid.length; j += 1) {
            const a = solid[i]!;
            const b = solid[j]!;
            // A header line's two kickers share its band, the right one set to the right.
            if (
              a.type === 'text' &&
              b.type === 'text' &&
              a.textCase === 'upper' &&
              b.textCase === 'upper'
            )
              continue;
            const name = (e: Placed) => ('label' in e && e.label) || e.type;
            expect(overlap(a, b), `${l.id} ${shape}: "${name(a)}" / "${name(b)}"`).toBe(false);
          }
        }
      }
    });
  }

  it('keep every chart a real chart an author edits, the mark that matters in the theme’s colour', () => {
    for (const box of Object.values(BOXES)) {
      for (const l of DATA.filter((d) => d.id !== 'pictogram')) {
        expect(charts(l.build(box)).length, l.id).toBeGreaterThan(0);
      }
    }
    // One column, bar or part in the theme's colour, the rest in slates.
    for (const id of ['chart-story', 'ranking', 'market-share']) {
      const [chart] = charts(build(id));
      const own = chart!.pieSlices!.filter((s) => s.color === undefined);
      expect(own, id).toHaveLength(1);
    }
    expect(charts(build('ranking'))[0]!.pieSlices![0]!.label).toBe('Calderdale');
    expect(charts(build('chart-story'))[0]!.pieSlices!.at(-1)!.color).toBeUndefined();
    // A trend against its benchmark: the benchmark in the slate, the axis over the data.
    const [trend] = charts(build('trend-story'));
    expect(trend!.lineSeries!.map((s) => s.color)).toEqual([undefined, CHART_CONTEXT]);
    expect(trend!.chartAxisFromData).toBe(true);
    // The scorecard's sparklines: one a measure, each read over its own range.
    const sparks = charts(build('kpi-dashboard'));
    expect(sparks).toHaveLength(4);
    expect(sparks.every((s) => s.chartAxisFromData)).toBe(true);
  });

  it('lead each with its own one thing, set larger than any other words', () => {
    const lead = (id: string, box = BOXES.a4) =>
      texts(build(id, box)).reduce((a, b) => ((b.textScale ?? 0) > (a.textScale ?? 0) ? b : a))
        .label;
    for (const box of [BOXES.a4, BOXES.square, BOXES.landscape]) {
      expect(lead('big-number', box)).toBe('1.28M');
      expect(lead('pictogram', box)).toBe('7 in 10');
      expect(lead('trend-story', box)).toBe('−41%');
    }
    expect(lead('chart-story')).toBe('2.2×');
    expect(lead('ranking')).toMatch(/^Calderdale recycles/);
  });

  it('mark one thing in the accent: a pill, a status or the people in the share', () => {
    for (const box of Object.values(BOXES)) {
      for (const l of DATA.filter((d) => d.id !== 'pictogram')) {
        expect(accents(l.build(box)), l.id).toHaveLength(1);
      }
      // Seven people in ten, each a head and a body.
      expect(accents(build('pictogram', box))).toHaveLength(14);
    }
    const pill = (id: string) => (accents(build(id))[0] as { label?: string }).label;
    expect(pill('big-number')).toBe('▲ 34% on last year');
    expect(pill('kpi-dashboard')).toBe('Behind');
    expect(pill('market-share')).toBe('Best seller');
  });

  it('cite their source at the foot on every page', () => {
    for (const box of Object.values(BOXES)) {
      for (const l of DATA) {
        const source = texts(l.build(box)).find((t) => t.label?.startsWith('Source:'));
        expect(source, `${l.id}`).toBeDefined();
        expect(source!.y + source!.height, l.id).toBeGreaterThan(box.y + box.height - 2);
      }
    }
  });

  it('keep the same texts on every tall page, so words written for one fit another; a square drops at most a few', () => {
    const labels = (id: string, box: (typeof BOXES)[keyof typeof BOXES]) =>
      build(id, box).flatMap((el) => ('label' in el && el.label ? [el.label] : []));
    for (const l of DATA) {
      const a4 = labels(l.id, BOXES.a4);
      for (const box of [BOXES.letter, BOXES.post, BOXES.story])
        expect(labels(l.id, box), l.id).toEqual(a4);
      for (const box of [BOXES.square, BOXES.landscape]) {
        const some = labels(l.id, box);
        expect(a4, l.id).toEqual(expect.arrayContaining(some));
        // (A square drops at most its lead, three facts (a label and a value each) or the notes under three moments.)
        expect(some.length, l.id).toBeGreaterThanOrEqual(a4.length - 7);
      }
    }
  });

  it('place a doughnut’s hole where the chart draws it, its key beside it', () => {
    expect(chartKeyWidth(1000, 600)).toBeCloseTo(130 * (600 / 240) ** 0.6);
    expect(chartKeyWidth(200, 200)).toBe(80);
    expect(doughnutHole(10, 20, 300, 200)).toEqual({ cx: 160, cy: 120, r: 200 * 0.43 * 0.6 });
  });

  // A fixed green or rose read under 4.5:1 on a dark page: the moves take the page's ink, their ▲ ▼ or sign the way.
  it('set every change in the page’s ink, so it reads on a dark page as on a light one', () => {
    const moves = texts(build('kpi-dashboard')).filter((t) => /^[▲▼]/.test(t.label ?? ''));
    expect(moves).toHaveLength(4);
    for (const t of moves) expect(t.textColor, t.label).toBeUndefined();
    for (const box of [BOXES.a4, BOXES.square, BOXES.landscape]) {
      const table = build('market-share', box).find((el) => el.type === 'table')!;
      expect(table.type === 'table' && table.cellStyles?.flat().some((c) => c?.textColor)).toBe(
        false,
      );
    }
  });

  it('set a square’s doughnut with its key under it, the ring wider than the table beside it, under the headline', () => {
    const els = build('market-share', BOXES.square);
    const chart = charts(els)[0]!;
    const table = els.find((el) => el.type === 'table')!;
    expect(chart.chartLegendPosition).toBe('bottom');
    expect(chart.width).toBeGreaterThan(table.width);
    const title = texts(els).find((t) => t.label?.startsWith('Sourdough'))!;
    expect(chart.y - (title.y + title.height)).toBeLessThan(BOXES.square.height * 0.08);
  });
});
