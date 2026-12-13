// The last Data infographic layout (Work Tracker 1744), the KPI Scorecard: a regular check of four measures against
// their targets; and the catalogue entries for all seven.
import type { Element } from '@livedocuments/document';
import { kit, type Kit, type LayoutBox } from './page-layout-kit';
import type { PageLayout } from './page-layouts';
import { CROSS_ROSE, TICK_GREEN } from './page-layout-parts';
import { chartTextPx } from './layout-chart-kit';
import { hairline, labelPx, muted, tagPill } from './slide-layout-kit';
import { bold, header, shapeOf, type } from './page-layout-tall-kit';
import { below, block, intro } from './page-layouts-set-content';
import { figure } from './page-layouts-set-highlights';
import {
  above,
  bigNumberPage,
  chartStoryPage,
  dataSource,
  trendStoryPage,
} from './page-layouts-set-data';
import { marketSharePage, pictogramPage, rankingPage } from './page-layouts-set-data-2';

export type DataSetLayoutId =
  | 'big-number'
  | 'chart-story'
  | 'trend-story'
  | 'ranking'
  | 'market-share'
  | 'pictogram'
  | 'kpi-dashboard';

// ---------- KPI Scorecard: four measures against their targets, what moved and the one behind.

export const KPI = {
  header: ['Pebble Home · Monthly scorecard', 'October 2027'] as const,
  title: 'Three of four measures on track',
  lead: 'October against September, each with its last six months.',
  columns: ['Measure', 'Now', 'Last six months'] as const,
  months: ['May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct'],
  rows: [
    ['Orders', 'Target 11,000', '12,400', '▲ 8% on Sep', true, [9.0, 10.0, 9.6, 10.8, 11.5, 12.4]],
    ['Repeat customers', 'Target 35%', '38%', '▲ 3 pts on Sep', true, [31, 32, 34, 35, 36, 38]],
    ['Deliveries on time', 'Target 95%', '96%', '▲ 1 pt on Sep', true, [93, 94, 95, 94, 95, 96]],
    ['Replies in an hour', 'Target 80%', '71%', '▼ 6 pts on Sep', false, [82, 80, 79, 77, 77, 71]],
  ] as const,
  onTrack: 'On track',
  behind: 'Behind',
  source: 'Source: order, delivery and support systems, May to October 2027.',
};

/** The measures from `y` to `end`: a quiet header row, then each under a hairline: its name in bold, its target
 *  quieter and its status in a pill (tinted when on track, solid in the accent when behind, so the one that needs the
 *  room leads); the figure in display type and how it moved under it, green or rose; and its last six months as a real
 *  line chart. */
function measureRows(k: Kit, y: number, end: number, units: number) {
  const { width: W } = k.box;
  const { u } = k;
  // A landscape page sets each status in a column of its own at the right; a tall page or a square under the target.
  const statusCol = k.wide;
  const pillW = u * 17;
  const pillH = u * units * 1.5;
  const nameW = W * (statusCol ? 0.26 : 0.36);
  const figX = nameW + u * 3;
  const figW = W * (statusCol ? 0.17 : 0.26);
  const sparkX = figX + figW + u * 3;
  const sparkW = W - sparkX - (statusCol ? pillW + u * 6 : 0);
  const quiet = (x: number, w: number, label: string) =>
    muted(block(k, x, y, w, label, { ...bold(k, 2.3), textCase: 'upper', letterSpacing: 0.1 }));
  const heads = [
    quiet(0, nameW, KPI.columns[0]),
    quiet(figX, figW, KPI.columns[1]),
    quiet(sparkX, sparkW, KPI.columns[2]),
  ];
  const rowsTop = below(k, heads[0]!) + u * 2;
  const rowH = (end - rowsTop) / KPI.rows.length;
  const pad = Math.min(u * 3, rowH * 0.12);
  return [
    ...heads,
    ...KPI.rows.flatMap(([name, target, value, move, good, last], i) => {
      const ry = rowsTop + i * rowH;
      const n = block(k, 0, ry + pad, nameW, name, bold(k, units));
      const t = muted(block(k, 0, below(k, n), nameW, target, type(k, units * 0.8)));
      const fig = figure(k, figX, ry + pad, figW, value, units * (statusCol ? 1.9 : 2.1));
      const m = block(k, figX, below(k, fig), figW, move, {
        ...bold(k, units * 0.86),
        textColor: good ? TICK_GREEN : CROSS_ROSE,
      });
      const sparkH = rowH - pad * 2;
      return [
        hairline(k, 0, ry, W),
        n,
        t,
        tagPill(
          k,
          good ? 'tint' : 'accent',
          statusCol ? W - pillW : 0,
          statusCol ? ry + (rowH - pillH) / 2 : below(k, t) + u,
          pillW,
          pillH,
          good ? KPI.onTrack : KPI.behind,
          { textSize: labelPx(k, units * 0.72) },
        ),
        fig,
        m,
        k.shape('line-chart', sparkX, ry + pad, sparkW, sparkH, {
          chartLegend: false,
          chartAxisFromData: true,
          lineCategories: KPI.months,
          lineSeries: [{ name, values: [...last] }],
          textSize: chartTextPx(k, sparkW, sparkH, 2.1),
        }),
      ] as Element[];
    }),
  ];
}

/** KPI Scorecard: a header line, the headline saying how many are on track and a lead, four measures (each its target,
 *  status, figure, move and last six months) and the source. */
export function kpiScorecardPage(k: Kit): Element[] {
  const { width: W, height: H } = k.box;
  const { u } = k;
  const shape = shapeOf(k);
  const top = header(k, ...KPI.header);
  const src = dataSource(k, 0, shape === 'wide' ? W * 0.6 : W, KPI.source);
  const end = above(k, src) - u * 4;
  if (shape === 'square') {
    // The lead gives way: the headline and the four measures.
    const t = block(k, 0, u * 11, W, KPI.title, bold(k, 5.2));
    return [...top, t, ...measureRows(k, below(k, t) + u * 5, end, 3), src];
  }
  const roomy = H / u >= 140;
  const wide = shape === 'wide';
  const head = intro(
    k,
    0,
    u * 13,
    wide ? W * 0.9 : W,
    KPI.title,
    wide ? 5.8 : roomy ? 7 : 6.6,
    KPI.lead,
    wide ? 3 : 3.2,
  );
  return [
    ...top,
    ...head.els,
    ...measureRows(k, head.bottom + u * (wide ? 5 : 8), end, wide ? 3 : roomy ? 3.6 : 3.4),
    src,
  ];
}

// The Data infographic layouts. Big Number, Chart Story, Trend Story, Ranking, Share of the Whole, Pictogram and KPI
// Scorecard keep their ids, rebuilt; each says what it is, when to reach for it, when not to and what to fill in. A
// chart's figures are its data, set on the chart after the words (a text fill never changes them).
export const DATA_SET_LAYOUTS: readonly PageLayout[] = [
  {
    id: 'big-number',
    category: 'data',
    label: 'Big Number',
    description: 'One headline figure set huge, how it moved and its year as an area chart',
    whenToUse:
      'One headline KPI and its year. Not a fun fact (Did You Know?). Fill figure, what, move, 3 facts.',
    build: (b: LayoutBox) => bigNumberPage(kit(b)),
  },
  {
    id: 'chart-story',
    category: 'data',
    label: 'Chart Story',
    description: 'One column chart that proves the headline, its key column in colour',
    whenToUse:
      'One chart, one point. Not a trend vs a benchmark. Fill title, lead, figure, sum; set the data.',
    build: (b: LayoutBox) => chartStoryPage(kit(b)),
  },
  {
    id: 'trend-story',
    category: 'data',
    label: 'Trend Story',
    description: 'A measure against last year on a line chart, and three moments that moved it',
    whenToUse:
      'A trend against last year or plan. Not one series. Fill title, figure, 3 moments; set the data.',
    build: (b: LayoutBox) => trendStoryPage(kit(b)),
  },
  {
    id: 'ranking',
    category: 'data',
    label: 'Ranking',
    description: 'Up to eight things ranked as bars, the leader in colour and named',
    whenToUse:
      'Up to eight ranked on one measure. Not over time. Fill title (who leads), why, facts; set data.',
    build: (b: LayoutBox) => rankingPage(kit(b)),
  },
  {
    id: 'market-share',
    category: 'data',
    label: 'Share of the Whole',
    description:
      'A doughnut with the leading share in its hole, and a table of how each part moved',
    whenToUse:
      'Up to five parts of one whole. Not more parts (Ranking). Fill title, share, table; set data.',
    build: (b: LayoutBox) => marketSharePage(kit(b)),
  },
  {
    id: 'pictogram',
    category: 'data',
    label: 'Pictogram',
    description: 'A ratio like 7 in 10 set huge, ten people and the share group by group',
    whenToUse:
      'A share of people, as 7 in 10. Not a money or count KPI. Fill ratio, what, 3 short groups.',
    build: (b: LayoutBox) => pictogramPage(kit(b)),
  },
  {
    id: 'kpi-dashboard',
    category: 'data',
    label: 'KPI Scorecard',
    description: 'Four measures against targets, each a figure, its move, a sparkline and a status',
    whenToUse:
      'Four measures against targets. Not one KPI (Big Number). Fill title, 4 short-named rows, source.',
    build: (b: LayoutBox) => kpiScorecardPage(kit(b)),
  },
];
