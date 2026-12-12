// The Data slide layouts (docs/specs/007-editor/pages-mode.md "Slide layouts", Data; Work Tracker 1733): the slides that
// show numbers, each built for one data job (a chart that proves a point, a trend against last year, three figures, goals
// against targets, a ranking, a share of a whole, a table to read), each headline stating the insight. Pure builders on
// the slide kit, in units of the slide's height, so a 16:9 slide (178 units wide) and a 4:3 one (133) both fit; display
// type steps down on the narrower slide. Charts are real chart elements an author edits in Data, highlighted by colour:
// the mark that proves the headline takes the theme's chart colour, the rest a quiet slate of their own (the chart's
// per-datum colour, chartHighlight). Every slide cites its source at the foot. Sample figures tell one story: Fieldwork's
// second quarter of 2027.
import {
  createTable,
  type Element,
  type PieSlice,
  type TableElement,
} from '@livedocuments/document';
import { kit, type Kit, type LayoutBox } from './page-layout-kit';
import {
  columns,
  display,
  displayTitle,
  eyebrow,
  hairline,
  labelledFact,
  labelPx,
  lead,
  muted,
  narrowSlide,
  slideType,
  smallLabel,
  tagPill,
} from './slide-layout-kit';
import type { LayoutCategoryId } from './layout-categories';

export type DataSlideLayoutId =
  | 'slide-chart-headline'
  | 'slide-trend-benchmark'
  | 'slide-three-numbers'
  | 'slide-goal-scorecard'
  | 'slide-ranked-bars'
  | 'slide-share-of-total'
  | 'slide-figures-table';

// ---------- The Data slides' parts

/** The quiet slate the marks that are context take, so the one the headline is about leads: a mid slate reads as
 *  recessive on a light page and a dark one alike, and differs from every theme's chart colour in lightness. */
export const CHART_CONTEXT = '#8a98ac';
// The lighter slates a share's smaller parts step through after CHART_CONTEXT, so the chart's key tells them apart.
const SHARE_SLATES = [CHART_CONTEXT, '#b4bfcd', '#d5dce5'] as const;

/** A chart's own text size (an exact px, the Text Size a chart stores): its axis and category labels drawn `units` of
 *  the slide tall once the chart grows them with its size (chart-style.ts chartTickPx, chartTextScale). */
export function chartTextPx(k: Kit, w: number, h: number, units: number): number {
  const grow = Math.max(1, (Math.min(w, h) / 240) ** 0.6);
  return Math.min(48, Math.max(6, Math.round((k.u * units) / (0.8 * grow))));
}

/** A chart's data with one mark highlighted: every slice but `highlight` given the context slate, `highlight` left to
 *  the theme's chart colour, so the mark the headline is about leads and a theme change re-colours it. */
export function chartHighlight(
  data: readonly (readonly [string, number])[],
  highlight: number,
  slates: readonly string[] = [CHART_CONTEXT],
): PieSlice[] {
  let n = 0;
  return data.map(([label, value], i) =>
    i === highlight ? { label, value } : { label, value, color: slates[n++ % slates.length]! },
  );
}

/** An eyebrow in the quieter ink over the headline, which states the insight over up to two lines: the head most Data
 *  slides share, `w` wide. */
function head(k: Kit, kicker: string, title: string, w = k.box.width * 0.8): Element[] {
  const { u } = k;
  return [
    muted(eyebrow(k, 0, 0, w, kicker)),
    displayTitle(k, 0, u * 7.5, w, u * 17, title, 6.6, 5.4),
  ];
}

// The source line's height at the slide's foot.
const SOURCE_H = 5;

/** Where the figures came from: a line in the quieter ink at the slide's foot, `x` along and `w` wide. */
function sourceLine(k: Kit, label: string, x = 0, w = k.box.width - x): Element {
  const { u } = k;
  return muted(
    k.text(x, k.box.height - u * SOURCE_H, w, u * SOURCE_H, label, {
      ...slideType(k, 2.6),
      textAlignY: 'bottom',
    }),
  );
}

/** A figure in display type, one line tall at its size, held to the top of its box. */
function figure(
  k: Kit,
  x: number,
  y: number,
  w: number,
  label: string,
  wide: number,
  narrow: number,
): Element {
  const units = narrowSlide(k) ? narrow : wide;
  return k.text(x, y, w, k.u * units * 1.3, label, { ...display(k, wide, narrow) });
}

/** A labelled figure: a figure in display type over a small bold label in the quieter ink saying what it counts (2.1% / June churn). */
function labelledFigure(
  k: Kit,
  x: number,
  y: number,
  w: number,
  label: string,
  value: string,
): Element[] {
  const { u } = k;
  // The figure first and what it counts under it, as a reader (and a describe-a-page model) pairs them: a label
  // above would read as the line under the figure stacked over it.
  const big = figure(k, x, y, w, value, 6.8, 5.6);
  return [big, smallLabel(k, x, y + (big.type === 'text' ? big.height : 0) + u * 0.6, w, label)];
}

/** A tinted pill sized to its words (▲ 61% ON Q1): how a figure moved. Its sample carries words, so the slot reads as a line an agent writes, never a figure. */
function movePill(k: Kit, x: number, y: number, room: number, label: string): Element {
  const { u } = k;
  // One width for every move, held to its column: the words written into it (a deck's, an agent's) replace the
  // sample's, so a pill sized to the sample would wrap a longer move.
  return tagPill(k, 'tint', x, y, Math.min(room, u * 34), u * 6.5, label);
}

/** A thin upright line of the hairline's slate: a rail between a chart and its figures. */
function railLine(k: Kit, x: number, y: number, h: number): Element {
  const line = hairline(k, x, y, h);
  return line.type === 'shape' ? { ...line, width: line.height, height: Math.round(h) } : line;
}

// ---------- The layouts

const REPORTS = [
  ['Jan', 1180],
  ['Feb', 1240],
  ['Mar', 1310],
  ['Apr', 2860],
  ['May', 3540],
  ['Jun', 4020],
] as const;

/** Chart and Headline: down the left an eyebrow, the headline stating what the chart proves and, over a hairline at
 *  the foot, the figure that sums it up and what it counts; the chart filling the right, its last column in the
 *  theme's chart colour and the rest in the context slate, each column's value over it, the source under it. */
export function chartHeadlineSlide(k: Kit): Element[] {
  const { width: W, height: H } = k.box;
  const { u } = k;
  const colW = narrowSlide(k) ? W * 0.38 : W * 0.32;
  const x = colW + u * 9;
  const w = W - x;
  const chartH = H - u * 9;
  const footTop = H - u * 30;
  return [
    muted(eyebrow(k, 0, 0, colW, 'REPORTS FILED ON SITE · 2027')),
    displayTitle(
      k,
      0,
      u * 8,
      colW,
      footTop - u * 12,
      'On-site reports tripled after the tablet launched',
      6.4,
      5.2,
    ),
    hairline(k, 0, footTop, colW),
    figure(k, 0, footTop + u * 4, colW, '3.4×', 11, 9),
    muted(
      k.text(
        0,
        footTop + u * 18.5,
        colW,
        H - footTop - u * 18.5,
        'more reports filed on site in June than in January',
        slideType(k, 3.2),
      ),
    ),
    k.shape('bar-chart', x, 0, w, chartH, {
      pieSlices: chartHighlight(REPORTS, REPORTS.length - 1),
      chartLegend: false,
      chartValues: true,
      textSize: chartTextPx(k, w, chartH, 2.9),
    }),
    sourceLine(k, 'Source: Fieldwork report logs, January to June 2027.', x),
  ];
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun'];

/** Trend and Benchmark: an eyebrow and the headline; a line chart of the measure in the theme's chart colour against
 *  its benchmark (the same months last year, the plan) in the context slate, its axis over the data rather than from
 *  zero so the gap between the lines reads, its key under it; beside it, behind a thin rail, three labelled figures:
 *  where the measure stands, how far it moved against the benchmark, and what that is worth. */
export function trendBenchmarkSlide(k: Kit): Element[] {
  const { width: W, height: H } = k.box;
  const { u } = k;
  // Straight under a headline of two lines, so no band opens between the head and the chart.
  const top = u * 26;
  const railW = narrowSlide(k) ? u * 34 : u * 40;
  const chartW = W - railW - u * 8;
  const chartH = H - top - u * 8;
  const x = chartW + u * 8;
  const facts = [
    ['June churn', '2.1%'],
    ['On last June', '−1.4 pts'],
    ['Customers kept', '1,900'],
  ] as const;
  const step = (chartH - u * 2) / facts.length;
  return [
    ...head(
      k,
      'MONTHLY CHURN · 2027 AGAINST 2026',
      'Churn fell every month since onboarding changed',
    ),
    k.shape('line-chart', 0, top, chartW, chartH, {
      lineCategories: MONTHS,
      lineSeries: [
        { name: '2027', values: [3.6, 3.4, 3.1, 2.7, 2.4, 2.1] },
        { name: '2026', values: [3.4, 3.5, 3.6, 3.5, 3.6, 3.5], color: CHART_CONTEXT },
      ],
      chartLegend: true,
      chartLegendPosition: 'bottom',
      chartAxis: true,
      chartAxisFromData: true,
      textSize: chartTextPx(k, chartW, chartH, 2.8),
    }),
    railLine(k, x, top, chartH),
    ...facts.flatMap(([label, value], i) =>
      labelledFigure(k, x + u * 6, top + u * 2 + i * step, railW - u * 6, label, value),
    ),
    sourceLine(k, 'Source: billing system, January 2026 to June 2027.'),
  ];
}

const NUMBERS = [
  ['48k', 'paying teams', '▲ 61% ON Q1', 'from 30k at the end of March'],
  ['£1.9M', 'recurring revenue', '▲ 22% ON Q1', 'up from £1.56M in Q1'],
  ['2.1%', 'monthly churn', '▼ 0.4 PTS', 'the lowest since launch'],
] as const;

/** Three Numbers: an eyebrow and the headline; three columns along the foot, each over a hairline: the figure in
 *  display type, what it counts in bold, how it moved in a tinted pill and a note in the quieter ink. */
export function threeNumbersSlide(k: Kit): Element[] {
  const { width: W, height: H } = k.box;
  const { u } = k;
  const top = H - u * 62;
  return [
    ...head(k, 'Q2 2027 · AGAINST Q1', 'Teams grew faster than seats this quarter'),
    ...columns(W, NUMBERS.length, u * 7).flatMap(({ at, size }, i) => {
      const [value, counts, move, note] = NUMBERS[i]!;
      return [
        hairline(k, at, top, size),
        figure(k, at, top + u * 3, size, value, 14, 10.4),
        k.text(at, top + u * 23, size, u * 6, counts, { ...slideType(k, 3.8), textBold: true }),
        movePill(k, at, top + u * 31, size, move),
        muted(k.text(at, top + u * 40.5, size, u * 9, note, slideType(k, 3))),
      ];
    }),
    sourceLine(k, 'Source: finance close and billing system, 30 June 2027.'),
  ];
}

const GOALS = [
  ['Paying teams', '48k', 80, 'out of 60k', 'On track'],
  ['Recurring revenue', '£1.9M', 63, 'out of £3M', 'On track'],
  ['Reply within an hour', '91%', 96, 'out of 95%', 'On track'],
  ['Roles filled', '9', 75, 'out of 12', 'Behind'],
] as const;

/** Goal Scorecard: an eyebrow and the headline; a quiet header row (Goal, So far, Against the year's target, Status)
 *  and four goals over hairlines, each its name in bold, the figure so far in display type, a bar filled to its share
 *  of the target and the target, and its status in a pill: tinted when on track, solid in the accent when not, so the
 *  goal that needs the room leads. */
export function goalScorecardSlide(k: Kit): Element[] {
  const { width: W, height: H } = k.box;
  const { u } = k;
  const narrow = narrowSlide(k);
  const nameW = W * (narrow ? 0.33 : 0.28);
  const valueX = nameW + u * 3;
  const valueW = W * 0.15;
  const barX = valueX + valueW + u * 3;
  const statusW = u * 20;
  const ofW = narrow ? u * 19 : u * 21;
  const barW = W - barX - statusW - ofW - u * 7;
  const headY = u * 31;
  const top = u * 38;
  // The rows stop short of the foot, so a deck's corner ornament there never runs into the last row's pill.
  const rowH = (H - top - u * 7) / GOALS.length;
  const quiet = (x: number, w: number, label: string) =>
    muted(k.text(x, headY, w, u * 5, label, { ...slideType(k, 2.6), textBold: true }));
  return [
    ...head(k, '2027 GOALS · TO 30 JUNE', 'Three of our four goals for the year are on track'),
    quiet(0, nameW, 'Goal'),
    quiet(valueX, valueW, 'So far'),
    quiet(barX, barW + ofW, 'Against the year’s target'),
    quiet(W - statusW, statusW, 'Status'),
    ...GOALS.flatMap(([name, value, progress, target, status], i) => {
      const y = top + i * rowH;
      const mid = y + rowH / 2;
      return [
        hairline(k, 0, y, W),
        k.text(0, y, nameW, rowH, name, {
          ...slideType(k, 3.4),
          textBold: true,
          textAlignY: 'middle',
        }),
        k.text(valueX, y, valueW, rowH, value, {
          ...display(k, 5.4, 4.6),
          textAlignY: 'middle',
        }),
        // The theme's own bar, its fill the theme's accent on a light page and a dark one alike, with no percentage of
        // its own: the figure and the target beside it say how far.
        k.shape('progress-bar', barX, mid - u * 1.7, barW, u * 3.4, {
          progress,
          progressHidePercent: true,
        }),
        muted(
          k.text(barX + barW + u * 3, y, ofW, rowH, target, {
            ...slideType(k, 3),
            textAlignY: 'middle',
          }),
        ),
        tagPill(
          k,
          status === 'Behind' ? 'accent' : 'tint',
          W - statusW,
          mid - u * 3.25,
          statusW,
          u * 6.5,
          status,
        ),
      ];
    }),
  ];
}

const REGIONS = [
  ['Leeds', 26],
  ['York', 31],
  ['Hull', 34],
  ['Bradford', 38],
  ['Sheffield', 41],
  ['Wakefield', 47],
] as const;

/** Ranked Bars: down the left an eyebrow naming the measure, the headline naming the leader, a lead saying why and the
 *  source at the foot; the bars ranked down the right, the leader in the theme's chart colour, the rest in the context
 *  slate, each named on its axis and its value at its end. */
export function rankedBarsSlide(k: Kit): Element[] {
  const { width: W, height: H } = k.box;
  const { u } = k;
  const colW = narrowSlide(k) ? W * 0.38 : W * 0.34;
  const x = colW + u * 9;
  const w = W - x;
  return [
    muted(eyebrow(k, 0, 0, colW, 'HOURS FROM VISIT TO SIGN-OFF')),
    displayTitle(k, 0, u * 8, colW, u * 30, 'Leeds signs off its reports fastest', 6.4, 5.2),
    lead(
      k,
      0,
      u * 42,
      colW,
      H - u * 50,
      'Its inspectors file on the roof; the slowest regions still type reports up at the office.',
    ),
    sourceLine(k, 'Source: report logs, Q2 2027.', 0, colW),
    k.shape('bar-chart', x, 0, w, H, {
      chartVariant: 'horizontal',
      pieSlices: chartHighlight(REGIONS, 0),
      chartLegend: false,
      chartValues: true,
      textSize: chartTextPx(k, w, H, 3),
    }),
  ];
}

const PLANS = [
  ['Teams', 38],
  ['Pro', 34],
  ['Starter', 18],
  ['Enterprise', 10],
] as const;

// How tall a chart's key below it stands (chart-frame.ts: a third of the chart at most, 72 px grown with the chart).
function keyHeight(w: number, h: number, legendPx: number): number {
  const grow = Math.max(1, (Math.min(w, h) / 240) ** 0.6);
  return Math.min(h * 0.32, 72 * grow * Math.max(1, legendPx / 18));
}

/** Share of Total: a doughnut down the left, the part that matters in the theme's chart colour and the rest in slates,
 *  its share set large in the hole and the chart's own key under it; down the right an eyebrow, the headline, a lead
 *  and, over a hairline at the foot, three labelled facts and the source. */
export function shareOfTotalSlide(k: Kit): Element[] {
  const { width: W, height: H } = k.box;
  const { u } = k;
  const chartW = narrowSlide(k) ? W * 0.46 : W * 0.42;
  const x = chartW + u * 9;
  const w = W - x;
  const textSize = chartTextPx(k, chartW, H, 3);
  const grow = Math.max(1, (Math.min(chartW, H) / 240) ** 0.6);
  // The ring's area: the chart less its key, the hole 0.6 of a radius 0.43 of the area's short side (chart-marks.ts).
  const areaH = H - keyHeight(chartW, H, textSize * grow);
  const hole = Math.min(chartW, areaH) * 0.43 * 0.6;
  const cy = areaH / 2;
  const holeW = hole * 1.6;
  const factsTop = H - u * 25;
  const facts = [
    ['A year ago', '21%'],
    ['Revenue', '£720k'],
    ['Teams', '1,840'],
  ] as const;
  return [
    k.shape('pie-chart', 0, 0, chartW, H, {
      chartVariant: 'doughnut',
      pieSlices: chartHighlight(PLANS, 0, SHARE_SLATES),
      chartLegend: true,
      chartLegendPosition: 'bottom',
      textSize,
    }),
    k.text(chartW / 2 - holeW / 2, cy - u * 9, holeW, u * 11, '38%', {
      ...display(k, 9, 7.4),
      textAlignX: 'center',
      textAlignY: 'bottom',
    }),
    muted(
      k.text(chartW / 2 - holeW / 2, cy + u * 2.5, holeW, u * 5, 'Teams plans', {
        ...slideType(k, 3),
        textAlignX: 'center',
      }),
    ),
    muted(eyebrow(k, x, 0, w, 'REVENUE BY PLAN · Q2 2027')),
    displayTitle(k, x, u * 8, w, u * 25, 'Teams plans now bring in the most revenue', 6.4, 5.2),
    lead(
      k,
      x,
      u * 36,
      w,
      factsTop - u * 41,
      'Teams overtook Pro in May, eight months after launch.',
    ),
    hairline(k, x, factsTop - u * 4, w),
    ...columns(w, facts.length, u * 4).flatMap(({ at, size }, i) =>
      labelledFact(k, x + at, factsTop, size, facts[i]![0], facts[i]![1]),
    ),
    sourceLine(k, 'Source: billing system, Q2 2027.', x),
  ];
}

const REGION_TABLE = [
  ['Region', 'Q1', 'Q2', 'Target', 'Against target'],
  ['Leeds', '1,240', '1,610', '1,500', '+7%'],
  ['York', '880', '1,020', '1,000', '+2%'],
  ['Hull', '760', '905', '900', '+1%'],
  ['Bradford', '690', '780', '850', '−8%'],
] as const;

/** A table of figures filling a box: names down the left, figures set right, a quiet header row with no band, a
 *  hairline between rows and no column rules or frame (tableRules 'rows'), roomy cells, and column `highlight` picked
 *  out in a soft wash of the theme with its figures in bold, as is a figure below zero (the one that misses). Its rules
 *  run the box's full width, from margin to margin. */
function figuresTable(
  k: Kit,
  y: number,
  h: number,
  rows: readonly (readonly string[])[],
  highlight: number,
): TableElement {
  const { width: W } = k.box;
  const cols = rows[0]?.length ?? 1;
  return {
    ...createTable(0, 0),
    x: Math.round(k.box.x),
    y: Math.round(k.box.y + y),
    width: Math.round(W),
    height: Math.round(h),
    cells: rows.map((r) => [...r]),
    colWidths: [Math.round(W * 0.26), ...Array.from({ length: cols - 1 }, () => null)],
    headerRow: true,
    headerColumn: false,
    headerFill: 'transparent',
    tableRules: 'rows',
    padding: 'lg',
    zebra: false,
    // Slide-sized type: a table's own text size is an exact px, the header row's a step quieter.
    textSize: labelPx(k, 3.4),
    cellStyles: rows.map((r, ri) =>
      r.map((cell, c) => ({
        alignX: c === 0 ? ('left' as const) : ('right' as const),
        ...(ri === 0 ? { textSize: labelPx(k, 2.7) } : {}),
        ...(ri > 0 && (c === highlight || /^[−-]\d/.test(cell)) ? { bold: true } : {}),
      })),
    ),
    highlightColumn: highlight,
  };
}

/** Table of Figures: an eyebrow and the headline; a table of figures under it, a header row, names down the left and
 *  figures set right, the column the headline is about picked out; the source at the foot. */
export function figuresTableSlide(k: Kit): Element[] {
  const { height: H } = k.box;
  const { u } = k;
  const top = u * 31;
  // The source is built first, so the headline has no line under it to take for a subtitle (its text slots are the
  // headline, the eyebrow and the source, and the table).
  return [
    sourceLine(k, 'Source: Fieldwork report logs, 1 April to 30 June 2027.'),
    ...head(k, 'REPORTS SIGNED OFF · Q2 2027', 'Every region beat its Q2 target except Bradford'),
    figuresTable(k, top, H - top - u * 10, REGION_TABLE, 2),
  ];
}

type DataLayout = {
  id: DataSlideLayoutId;
  category: LayoutCategoryId;
  label: string;
  description: string;
  whenToUse: string;
  build: (box: LayoutBox) => Element[];
};

const data = (
  id: DataSlideLayoutId,
  label: string,
  description: string,
  whenToUse: string,
  build: (k: Kit) => Element[],
): DataLayout => ({
  id,
  category: 'data',
  label,
  description,
  whenToUse,
  build: (b) => build(kit(b)),
});

// Each description says what the layout is, its whenToUse when to reach for it, when not to, and what to fill in. A
// chart's figures are its data, set on the chart after the words (a text fill never changes them).
export const DATA_SLIDE_LAYOUTS: readonly DataLayout[] = [
  data(
    'slide-chart-headline',
    'Chart and Headline',
    'A column chart, one column in colour, the headline and its figure',
    'One chart, one point. Not a benchmark. Fill title, eyebrow, figure, caption, source; set data.',
    chartHeadlineSlide,
  ),
  data(
    'slide-trend-benchmark',
    'Trend and Benchmark',
    'A line against its benchmark in slate, three figures beside it',
    'A trend against last year or plan. Not one series. Fill title, eyebrow, 3 figures, source; set data.',
    trendBenchmarkSlide,
  ),
  data(
    'slide-three-numbers',
    'Three Numbers',
    'Three figures with their moves',
    'Three equal figures. Not targets. Fill figure, label, move, note.',
    threeNumbersSlide,
  ),
  data(
    'slide-goal-scorecard',
    'Goal Scorecard',
    'Goals with bars and status',
    'Goals vs targets, one behind last. Not untargeted. Fill goal, figure, target, status.',
    goalScorecardSlide,
  ),
  data(
    'slide-ranked-bars',
    'Ranked Bars',
    'Ranked bars, the leader in colour',
    'Up to eight things ranked. Not time. Fill title (who leads), eyebrow, lead, source; set data.',
    rankedBarsSlide,
  ),
  data(
    'slide-share-of-total',
    'Share of Total',
    'A doughnut, the lead part in colour, its share in the middle',
    'Parts of a whole, up to five. Not more. Fill title, eyebrow, share, lead, 3 facts, source; set data.',
    shareOfTotalSlide,
  ),
  data(
    'slide-figures-table',
    'Table of Figures',
    'A table of figures',
    'Exact figures. Not plan features. Fill the table (six rows).',
    figuresTableSlide,
  ),
];
