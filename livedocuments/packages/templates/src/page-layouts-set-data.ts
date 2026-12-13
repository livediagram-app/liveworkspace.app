// The Data infographic layouts built for Work Tracker 1744 (docs/specs/007-editor/pages-mode.md "Layouts", Data
// infographics): the page that shows numbers, each built for one data job (a headline figure and its year, a chart that
// proves one point, a trend against its benchmark, a ranking, the parts of a whole, a ratio made human, a regular
// scorecard), each headline stating the insight. Pure builders on the page kit, the tall-page parts
// (page-layout-tall-kit.ts), the Content set's stacking parts and the chart parts (layout-chart-kit.ts), laid out in
// units of the page's short side, so a tall page, a square and a landscape page each get their own arrangement; nothing
// is shared with a slide's builder. Charts are real chart elements an author edits in Data, the mark that matters in the
// theme's chart colour and the context in a quiet slate; the accent is one shape (the Bold preset), a pill. Every page
// names its source at its foot. This file holds the shared parts, Big Number, Chart Story and Trend Story;
// -data-2.ts and -data-3.ts the rest.
import type { Element, TextElement } from '@livedocuments/document';
import type { Kit } from './page-layout-kit';
import { chartHighlight, chartTextPx, CHART_CONTEXT } from './layout-chart-kit';
import { hairline, muted } from './slide-layout-kit';
import { bold, facts, header, kicker, shapeOf, type } from './page-layout-tall-kit';
import { below, block, fitRows, footBlock, intro } from './page-layouts-set-content';
import { accentPill, figure } from './page-layouts-set-highlights';

/** Where the numbers came from: a quiet line at the foot of a column, its box as tall as its words. */
export const dataSource = (k: Kit, x: number, w: number, label: string, units = 2.4) =>
  muted(footBlock(k, x, w, label, type(k, units)));

/** Where a text starts, in the box's terms. */
export const above = (k: Kit, el: TextElement) => el.y - k.box.y;

/** A text moved so its box starts at `y` (in the box's terms). */
export const at = (k: Kit, el: TextElement, y: number): TextElement => ({
  ...el,
  y: Math.round(k.box.y + y),
});

/** A quiet caption naming what a chart shows (its measure and unit) over the chart, which fills the room to `end`. */
function captioned(
  k: Kit,
  x: number,
  y: number,
  w: number,
  end: number,
  caption: string,
  chart: (top: number, h: number) => Element,
): Element[] {
  const cap = muted(block(k, x, y, w, caption, type(k, 2.6)));
  const top = below(k, cap) + k.u * 1.5;
  return [cap, chart(top, Math.max(k.u * 16, end - top))];
}

// ---------- Big Number: one headline figure, how it moved and the year behind it.

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export const BIG = {
  header: ['Northgate Libraries · Annual report', '2026'] as const,
  kicker: 'Library visits',
  figure: '1.28M',
  what: 'visits to our nine libraries in 2026, the most since 2009.',
  move: '▲ 34% on last year',
  caption: 'Visits by month, thousands',
  visits: [78, 84, 96, 92, 101, 108, 117, 112, 104, 110, 118, 122],
  facts: [
    ['Top branch', 'Central'],
    ['Events held', '2,400'],
    ['Joined', '18,600'],
  ] as const,
  source: 'Source: library door counters, January to December 2026.',
};

/** The kicker, the figure as wide as `w` allows (up to `figUnits`), what it counts in bold and how it moved in the
 *  accent pill. Returns them and where they end. */
function bigStack(
  k: Kit,
  x: number,
  y: number,
  w: number,
  figUnits: number,
  units: number,
  pillBeside = false,
) {
  const { u } = k;
  const fig = figure(k, x, y + u * 6, w, BIG.figure, figUnits);
  const what = block(k, x, below(k, fig), w * (pillBeside ? 0.9 : 1), BIG.what, bold(k, units), 3);
  const pill = accentPill(k, x, below(k, what) + u * 4, BIG.move, 3);
  if (pillBeside) {
    // Level with the kicker, set to the right.
    const placed = {
      ...pill,
      x: Math.round(k.box.x + x + w - pill.width),
      y: Math.round(k.box.y + y - u * 0.5),
    };
    return {
      els: [kicker(k, x, y, w * 0.6, BIG.kicker), fig, what, placed] as Element[],
      bottom: below(k, what),
    };
  }
  return {
    els: [kicker(k, x, y, w, BIG.kicker), fig, what, pill] as Element[],
    bottom: pill.y - k.box.y + pill.height,
  };
}

/** The year as a real area chart under its caption, from `y` to `end`. */
function bigChart(k: Kit, x: number, y: number, w: number, end: number) {
  return captioned(k, x, y, w, end, BIG.caption, (top, h) =>
    k.shape('line-chart', x, top, w, h, {
      chartVariant: 'area',
      chartLegend: false,
      // A narrow chart names each month by its letter, so twelve fit under it.
      lineCategories: w < k.u * 60 ? MONTHS.map((m) => m[0]!) : MONTHS,
      lineSeries: [{ name: 'Visits, thousands', values: BIG.visits }],
      textSize: chartTextPx(k, w, h, 2.4),
    }),
  );
}

/** Big Number: a header line, the measure, the figure set as wide as the page, what it counts, how it moved in the
 *  accent pill, the year behind it as an area chart, three facts and the source. */
export function bigNumberPage(k: Kit): Element[] {
  const { width: W, height: H } = k.box;
  const { u } = k;
  const shape = shapeOf(k);
  const top = header(k, ...BIG.header);
  if (shape === 'wide') {
    // The figure and its facts down the left, the year down the right.
    const colW = W * 0.46;
    const rx = colW + u * 8;
    const src = dataSource(k, 0, colW, BIG.source);
    const stack = bigStack(k, 0, u * 14, colW, 24, 4);
    return [
      ...top,
      ...stack.els,
      ...facts(k, 0, above(k, src) - u * 15, colW, BIG.facts, 2.6),
      src,
      ...bigChart(k, rx, u * 14, W - rx, H),
    ];
  }
  const src = dataSource(k, 0, W, BIG.source);
  if (shape === 'square') {
    // The facts give way, and the move sits beside the measure: the figure and its year.
    const stack = bigStack(k, 0, u * 11, W, 22, 4, true);
    return [
      ...top,
      ...stack.els,
      ...bigChart(k, 0, stack.bottom + u * 5, W, above(k, src) - u * 4),
      src,
    ];
  }
  const roomy = H / u >= 140;
  // A page not much taller than A4's content (a 4:5 post, Letter) sets the figure smaller, so the chart keeps its room.
  const stack = bigStack(k, 0, u * 14, W, roomy ? 30 : 24, roomy ? 5 : 4.6, !roomy);
  const factsY = above(k, src) - u * 14;
  return [
    ...top,
    ...stack.els,
    ...bigChart(k, 0, stack.bottom + u * (roomy ? 7 : 5), W, factsY - u * (roomy ? 9 : 7)),
    ...facts(k, 0, factsY, W, BIG.facts),
    src,
  ];
}

// ---------- Chart Story: one chart that proves one point.

export const STORY = {
  header: ['Hartley Buses · Passenger report', 'Q3 2027'] as const,
  tag: 'Free fares trial',
  title: 'Free Saturday fares doubled weekend journeys',
  lead: 'Saturday journeys a month, in thousands, before and after fares went free on 6 July.',
  journeys: [
    ['Apr', 21],
    ['May', 22],
    ['Jun', 23],
    ['Jul', 41],
    ['Aug', 44],
    ['Sep', 46],
  ] as const,
  figure: '2.2×',
  sum: 'more Saturday journeys in September than in June',
  source: 'Source: ticket machines and bus passes, April to September 2027.',
};

/** The column chart, its values over the columns, the latest (the one the headline is about) in the theme's chart
 *  colour and the rest in the slate. */
function storyChart(k: Kit, x: number, y: number, w: number, h: number): Element {
  return k.shape('bar-chart', x, y, w, h, {
    pieSlices: chartHighlight(STORY.journeys, STORY.journeys.length - 1),
    chartLegend: false,
    chartValues: true,
    textSize: chartTextPx(k, w, h, 2.6),
  });
}

/** The figure that sums the chart up, over a hairline, and what it counts in bold beside it (under it where
 *  `stacked`), ending at `end`. */
function storySum(k: Kit, x: number, w: number, end: number, units: number, stacked: boolean) {
  const { u } = k;
  if (stacked) {
    const sum = block(k, x, 0, w, STORY.sum, bold(k, units * 0.3));
    const fig = figure(k, x, 0, w, STORY.figure, units);
    const sy = end - sum.height;
    const fy = sy - fig.height;
    return {
      els: [hairline(k, x, fy - u * 3, w), at(k, fig, fy), at(k, sum, sy)] as Element[],
      top: fy - u * 3,
    };
  }
  const figW = w * 0.3;
  const fig = figure(k, x, 0, figW, STORY.figure, units);
  const sum = block(k, x + figW + u * 4, 0, w - figW - u * 4, STORY.sum, bold(k, units * 0.3));
  const fy = end - fig.height;
  return {
    els: [
      hairline(k, x, fy - u * 3, w),
      at(k, fig, fy),
      at(k, sum, fy + Math.max(0, (fig.height - sum.height) / 2)),
    ] as Element[],
    top: fy - u * 3,
  };
}

/** Chart Story: a header line, an accent pill naming what is being tested, the headline stating what the chart proves,
 *  a lead saying what it counts, the column chart and the figure that sums it up; the source. */
export function chartStoryPage(k: Kit): Element[] {
  const { width: W, height: H } = k.box;
  const { u } = k;
  const shape = shapeOf(k);
  const top = header(k, ...STORY.header);
  if (shape === 'wide') {
    const colW = W * 0.36;
    const rx = W * 0.42;
    const pill = accentPill(k, 0, u * 14, STORY.tag);
    const head = intro(k, 0, u * 14 + pill.height + u * 3, colW, STORY.title, 5.8, STORY.lead, 2.8);
    const src = dataSource(k, 0, colW, STORY.source);
    const sum = storySum(k, 0, colW, above(k, src) - u * 5, 11, true);
    return [
      ...top,
      pill,
      ...head.els,
      ...sum.els,
      src,
      storyChart(k, rx, u * 12, W - rx, H - u * 12),
    ];
  }
  const square = shape === 'square';
  const roomy = H / u >= 140;
  const pill = accentPill(k, 0, u * (square ? 12 : 14), STORY.tag);
  const titleY = pill.y - k.box.y + pill.height + u * 3;
  // A square drops the lead: the headline and the chart.
  const head = square
    ? { els: [block(k, 0, titleY, W, STORY.title, bold(k, 6))] as Element[], bottom: 0 }
    : intro(k, 0, titleY, W, STORY.title, roomy ? 7.4 : 6.8, STORY.lead, roomy ? 3.4 : 3.2);
  const headEnd = square ? below(k, head.els[0] as TextElement) : head.bottom;
  const src = dataSource(k, 0, W, STORY.source);
  const sum = storySum(k, 0, W, above(k, src) - u * 5, square ? 10 : 13, false);
  const chartY = headEnd + u * (square ? 4 : 6);
  return [
    ...top,
    pill,
    ...head.els,
    storyChart(k, 0, chartY, W, sum.top - u * 4 - chartY),
    ...sum.els,
    src,
  ];
}

// ---------- Trend Story: a measure over time against its benchmark, and the moments that moved it.

export const TREND = {
  header: ['Riverside Energy · Customer report', '2027'] as const,
  title: 'Complaints fell every month after the new app',
  lead: 'Complaints per 1,000 customers, 2027 against the same months of 2026.',
  tag: 'Since January',
  figure: '−41%',
  months: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep'],
  now: [9.1, 8.8, 8.1, 7.0, 6.4, 6.0, 5.8, 5.6, 5.4],
  before: [9.0, 9.2, 8.9, 9.1, 9.3, 9.0, 9.2, 9.1, 9.0],
  kicker: 'What moved it',
  moments: [
    ['Mar', 'App launched', 'Bills explained line by line, in plain words.'],
    ['Jun', 'Meter readings by photo', 'No more estimated bills.'],
    ['Sep', 'Live chat, day and night', 'An answer in four minutes on average.'],
  ] as const,
  source: 'Source: Riverside Energy complaints log, January 2026 to September 2027.',
};

/** The line chart: the measure in the theme's chart colour against its benchmark in the slate, its axis over the data
 *  rather than from zero (so the gap between the lines reads) and its key under it. */
function trendChart(k: Kit, x: number, y: number, w: number, h: number): Element {
  return k.shape('line-chart', x, y, w, h, {
    lineCategories: TREND.months,
    lineSeries: [
      { name: '2027', values: TREND.now },
      { name: '2026', values: TREND.before, color: CHART_CONTEXT },
    ],
    chartLegend: true,
    chartLegendPosition: 'bottom',
    chartAxis: true,
    chartAxisFromData: true,
    textSize: chartTextPx(k, w, h, 2.4),
  });
}

/** The accent pill and the change set large under it, from `y`, `w` wide. Returns them and where they end. */
function trendFigure(k: Kit, x: number, y: number, w: number, units: number, right = false) {
  const pill = accentPill(k, x, y, TREND.tag);
  const pillX = right ? x + w - pill.width : x;
  const fig = figure(k, x, pill.y - k.box.y + pill.height + k.u * 1.5, w, TREND.figure, units);
  return {
    els: [
      { ...pill, x: Math.round(k.box.x + pillX) },
      right ? { ...fig, textAlignX: 'right' as const } : fig,
    ],
    bottom: below(k, fig),
  };
}

/** The moments from `y` to `end`: a kicker, then each under a hairline, its month in bold, what happened in bold and
 *  (unless `brief`) a quiet line on it. */
function moments(
  k: Kit,
  x: number,
  y: number,
  w: number,
  end: number,
  units: number,
  brief: boolean,
) {
  const { u } = k;
  const rowsTop = y + u * 6.5;
  const rowH = Math.min(u * (brief ? 14 : 12), (end - rowsTop) / TREND.moments.length);
  const monthW = Math.max(u * 12, w * 0.16);
  return [
    kicker(k, x, y, w, TREND.kicker),
    ...fitRows(k, rowsTop, rowH, units, (size) =>
      TREND.moments.map(([month, what, note], i) => {
        const ry = rowsTop + i * rowH;
        const pad = Math.min(u * 2.5, rowH * 0.2);
        const tx = x + monthW;
        const t = block(k, tx, ry + pad, w - monthW, what, bold(k, size));
        return [
          hairline(k, x, ry, w),
          block(k, x, ry + pad, monthW - u * 2, month, bold(k, size)),
          t,
          ...(brief
            ? []
            : [muted(block(k, tx, below(k, t), w - monthW, note, type(k, size * 0.86)))]),
        ];
      }),
    ),
  ];
}

/** Trend Story: a header line, the headline and a lead, the change set large under an accent pill, the measure against
 *  its benchmark as a line chart, three dated moments that moved it and the source. */
export function trendStoryPage(k: Kit): Element[] {
  const { width: W, height: H } = k.box;
  const { u } = k;
  const shape = shapeOf(k);
  const top = header(k, ...TREND.header);
  if (shape === 'wide') {
    const colW = W * 0.36;
    const rx = W * 0.42;
    const rw = W - rx;
    const head = intro(k, 0, u * 12, colW, TREND.title, 6.2, TREND.lead, 3);
    const fig = trendFigure(k, 0, head.bottom + u * 6, colW, 13);
    const momentsY = H - u * 42;
    return [
      ...top,
      ...head.els,
      ...fig.els,
      dataSource(k, 0, colW, TREND.source),
      trendChart(k, rx, u * 12, rw, momentsY - u * 5 - u * 12),
      ...moments(k, rx, momentsY, rw, H, 3, false),
    ];
  }
  // The headline and lead on the left, the change set large on the right.
  const square = shape === 'square';
  const roomy = H / u >= 140;
  const figW = W * 0.3;
  const headW = W - figW - u * 6;
  const head = square
    ? { els: [block(k, 0, u * 12, headW, TREND.title, bold(k, 5))] as Element[], bottom: 0 }
    : intro(k, 0, u * 14, headW, TREND.title, roomy ? 6.2 : 5.2, TREND.lead, roomy ? 3.2 : 2.9);
  const headEnd = square ? below(k, head.els[0] as TextElement) : head.bottom;
  const fig = trendFigure(k, W - figW, u * (square ? 12 : 14), figW, square ? 10 : 12, true);
  const src = dataSource(k, 0, W, TREND.source);
  const chartY = Math.max(headEnd, fig.bottom) + u * 5;
  if (square) {
    // The chart down the left, the moments (each its month and what happened) beside it.
    const chartW = W * 0.6;
    const mx = chartW + u * 6;
    return [
      ...top,
      ...head.els,
      ...fig.els,
      trendChart(k, 0, chartY, chartW, above(k, src) - u * 4 - chartY),
      ...moments(k, mx, chartY, W - mx, above(k, src) - u * 4, 3, true),
      src,
    ];
  }
  const momentsY = above(k, src) - u * 5 - u * (roomy ? 42.5 : 36);
  return [
    ...top,
    ...head.els,
    ...fig.els,
    trendChart(k, 0, chartY, W, momentsY - u * 5 - chartY),
    ...moments(k, 0, momentsY, W, above(k, src) - u * 3, roomy ? 3.4 : 2.9, false),
    src,
  ];
}
