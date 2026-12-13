// More Data infographic layouts (Work Tracker 1744): a ranking, the parts of a whole and a ratio made human. Same
// contract as page-layouts-set-data.ts: the page's content box in, themed elements out, real charts highlighted by
// colour, one accent pill, the source at the foot.
import { createTable, type Element, type TableElement } from '@livedocuments/document';
import type { Kit } from './page-layout-kit';
import {
  CHART_CONTEXT,
  chartHighlight,
  chartKeyHeight,
  chartKeyWidth,
  chartTextPx,
  doughnutHole,
} from './layout-chart-kit';
import { accentShape, hairline, labelPx, muted } from './slide-layout-kit';
import { bold, facts, header, kicker, shapeOf, type } from './page-layout-tall-kit';
import { below, block, fitRows, intro } from './page-layouts-set-content';
import { accentPill, figure } from './page-layouts-set-highlights';
import { above, at, dataSource } from './page-layouts-set-data';

/** The accent pill and, under it, the headline and lead (the headline alone where `lead` is 0). Returns them and where
 *  they end. */
function pillHead(
  k: Kit,
  x: number,
  y: number,
  w: number,
  tag: string,
  title: string,
  lead: string,
  titleUnits: number,
  leadUnits: number,
) {
  const pill = accentPill(k, x, y, tag);
  const ty = y + pill.height + k.u * 3;
  if (!leadUnits) {
    const t = block(k, x, ty, w, title, bold(k, titleUnits));
    return { els: [pill, t] as Element[], bottom: below(k, t) };
  }
  const head = intro(k, x, ty, w, title, titleUnits, lead, leadUnits);
  return { els: [pill, ...head.els], bottom: head.bottom };
}

// ---------- Ranking: things ranked by one measure, the leader named.

export const RANK = {
  header: ['West Yorkshire councils · Recycling', '2026 to 2027'] as const,
  tag: 'League table',
  title: 'Calderdale recycles more of its waste than anyone',
  lead: 'Food waste has been collected every week from every home there since 2024.',
  kicker: 'Household waste recycled, %',
  councils: [
    ['Calderdale', 54],
    ['Kirklees', 49],
    ['Leeds', 46],
    ['Wakefield', 44],
    ['Bradford', 41],
    ['York', 39],
    ['Harrogate', 37],
    ['Selby', 35],
  ] as const,
  facts: [
    ['Average', '43%'],
    ['2030 goal', '55%'],
    ['Best mover', 'York'],
  ] as const,
  source: 'Source: council waste returns, April 2026 to March 2027.',
};

/** The measure as a kicker over the ranked bars, the leader in the theme's chart colour and the rest in the slate,
 *  each named on its axis and its value at its end, from `y` to `end`. */
function rankChart(k: Kit, x: number, y: number, w: number, end: number): Element[] {
  const top = y + k.u * 6.5;
  const h = end - top;
  return [
    kicker(k, x, y, w, RANK.kicker),
    k.shape('bar-chart', x, top, w, h, {
      chartVariant: 'horizontal',
      pieSlices: chartHighlight(RANK.councils, 0),
      chartLegend: false,
      chartValues: true,
      textSize: chartTextPx(k, w, h, 2.8),
    }),
  ];
}

/** Ranking: a header line, an accent pill, the headline naming the leader and a lead saying why, the ranked bars under
 *  the measure, three facts and the source. */
export function rankingPage(k: Kit): Element[] {
  const { width: W, height: H } = k.box;
  const { u } = k;
  const shape = shapeOf(k);
  const top = header(k, ...RANK.header);
  if (shape === 'wide') {
    const colW = W * 0.42;
    const rx = W * 0.48;
    const head = pillHead(k, 0, u * 14, colW, RANK.tag, RANK.title, RANK.lead, 6.2, 3);
    const src = dataSource(k, 0, colW, RANK.source);
    return [
      ...top,
      ...head.els,
      ...facts(k, 0, above(k, src) - u * 15, colW, RANK.facts, 2.6),
      src,
      ...rankChart(k, rx, u * 14, W - rx, H),
    ];
  }
  const square = shape === 'square';
  const roomy = H / u >= 140;
  const src = dataSource(k, 0, W, RANK.source);
  // A square drops the lead and the facts: the headline and the bars.
  const head = square
    ? pillHead(k, 0, u * 12, W, RANK.tag, RANK.title, RANK.lead, 5.6, 0)
    : pillHead(k, 0, u * 14, W, RANK.tag, RANK.title, RANK.lead, roomy ? 7 : 6.6, 3.2);
  if (square) {
    return [
      ...top,
      ...head.els,
      ...rankChart(k, 0, head.bottom + u * 6, W, above(k, src) - u * 3),
      src,
    ];
  }
  const factsY = above(k, src) - u * 14;
  return [
    ...top,
    ...head.els,
    ...rankChart(k, 0, head.bottom + u * 7, W, factsY - u * 8),
    ...facts(k, 0, factsY, W, RANK.facts),
    src,
  ];
}

// ---------- Share of the Whole: the parts of one whole, the leading part named, and how each moved.

export const SHARE = {
  header: ['Fernway Bakery · Sales', 'January to October 2027'] as const,
  tag: 'Best seller',
  title: 'Sourdough is now half our sales',
  lead: 'Loaves and pastries sold, by product, against the same months of 2026.',
  parts: [
    ['Sourdough', 48, '+9 pts'],
    ['Croissants', 21, '−3 pts'],
    ['Rye', 14, '−2 pts'],
    ['Buns', 10, '−3 pts'],
    ['Other', 7, '−1 pt'],
  ] as const,
  share: '48%',
  hole: 'sourdough',
  source: 'Source: Fernway till sales, January to October 2027.',
};

// The slates the parts after the leader step through, lighter as they get smaller, one each.
const PART_SLATES = [CHART_CONTEXT, '#a5b1c0', '#bfc8d4', '#d7dde5'] as const;

/** The doughnut, the leading part in the theme's chart colour and the rest in stepping slates, its key beside it (or
 *  under it, where the doughnut has no width to spare), and the leader's share set large in the hole over what it is. */
function shareDoughnut(
  k: Kit,
  x: number,
  y: number,
  w: number,
  h: number,
  keyUnits = 2,
  key: 'right' | 'bottom' = 'right',
): Element[] {
  // A key beside it is held to what fits its column: the longest name, its swatch and the gap beside it.
  const keyW = chartKeyWidth(w, h);
  const longest = Math.max(...SHARE.parts.map(([name]) => name.length));
  const textSize =
    key === 'right'
      ? Math.min(chartTextPx(k, w, h, keyUnits), Math.floor(keyW / (longest * 0.58 + 2)))
      : chartTextPx(k, w, h, keyUnits);
  const { cx, cy, r } =
    key === 'right'
      ? doughnutHole(x, y, w - keyW, h)
      : doughnutHole(x, y, w, h - chartKeyHeight(w, h, textSize));
  const holeW = r * 1.5;
  const fig = figure(k, cx - holeW / 2, 0, holeW, SHARE.share, (r / k.u) * 0.62);
  const cap = muted(
    block(k, cx - holeW / 2, 0, holeW, SHARE.hole, type(k, Math.min(3, (r / k.u) * 0.2))),
  );
  const fy = cy - (fig.height + cap.height) / 2;
  return [
    k.shape('pie-chart', x, y, w, h, {
      chartVariant: 'doughnut',
      pieSlices: chartHighlight(
        SHARE.parts.map(([name, share]) => [name, share] as const),
        0,
        PART_SLATES,
      ),
      chartLegend: true,
      chartLegendPosition: key,
      textSize,
    }),
    { ...at(k, fig, fy), textAlignX: 'center' },
    { ...at(k, cap, fy + fig.height), textAlignX: 'center' },
  ];
}

/** The parts as a real table read as rows (a hairline between rows, no frame), a quiet header row, the leader's row in
 *  bold and each move signed, in the page's ink so it reads on a light page and a dark one. */
function shareTable(k: Kit, x: number, y: number, w: number, rowH: number): TableElement {
  const rows = [
    ['Product', 'Share', 'On 2026'],
    ...SHARE.parts.map(([n, s, m]) => [n, `${s}%`, m]),
  ];
  return {
    ...createTable(0, 0),
    x: Math.round(k.box.x + x),
    y: Math.round(k.box.y + y),
    width: Math.round(w),
    height: Math.round(rowH * rows.length),
    cells: rows,
    colWidths: [Math.round(w * 0.46), null, null],
    headerRow: true,
    headerColumn: false,
    headerFill: 'transparent',
    tableRules: 'rows',
    zebra: false,
    textSize: labelPx(k, 2.9),
    cellStyles: rows.map((row, r) =>
      row.map((_, c) => ({
        alignX: c === 0 ? ('left' as const) : ('right' as const),
        ...(r === 0 ? { textSize: labelPx(k, 2.4) } : {}),
        ...(r === 1 ? { bold: true } : {}),
      })),
    ),
  };
}

/** Share of the Whole: a header line, an accent pill naming the leader, the headline and a lead, the doughnut with the
 *  leader's share in its hole, a table of every part and how it moved, and the source. */
export function marketSharePage(k: Kit): Element[] {
  const { width: W, height: H } = k.box;
  const { u } = k;
  const shape = shapeOf(k);
  const top = header(k, ...SHARE.header);
  const rows = SHARE.parts.length + 1;
  if (shape === 'wide') {
    // The doughnut down the left; the headline, lead, table and source down the right.
    const chartW = W * 0.44;
    const rx = W * 0.5;
    const rw = W - rx;
    const head = pillHead(k, rx, u * 14, rw, SHARE.tag, SHARE.title, SHARE.lead, 6.2, 3);
    const src = dataSource(k, rx, rw, SHARE.source);
    const rowH = Math.min(u * 6.5, (above(k, src) - u * 4 - head.bottom - u * 6) / rows);
    return [
      ...top,
      ...shareDoughnut(k, 0, u * 12, chartW, H - u * 12),
      ...head.els,
      shareTable(k, rx, above(k, src) - u * 4 - rowH * rows, rw, rowH),
      src,
    ];
  }
  const square = shape === 'square';
  const roomy = H / u >= 140;
  const src = dataSource(k, 0, W, SHARE.source);
  if (square) {
    // The doughnut, its key under it so the ring takes the column's width, beside the table, the two set straight under
    // the headline; the lead gives way.
    const head = pillHead(k, 0, u * 12, W, SHARE.tag, SHARE.title, SHARE.lead, 5.6, 0);
    const y = head.bottom + u * 5;
    const end = above(k, src) - u * 4;
    const chartW = W * 0.52;
    const chartH = end - y;
    const ring = doughnutHole(
      0,
      y,
      chartW,
      chartH - chartKeyHeight(chartW, chartH, chartTextPx(k, chartW, chartH, 2)),
    );
    const rowH = Math.min(u * 7, chartH / rows);
    const tableY = Math.max(y, ring.cy - (rowH * rows) / 2);
    return [
      ...top,
      ...head.els,
      ...shareDoughnut(k, 0, y, chartW, chartH, 2, 'bottom'),
      shareTable(k, chartW + u * 5, tableY, W - chartW - u * 5, rowH),
      src,
    ];
  }
  const head = pillHead(k, 0, u * 14, W, SHARE.tag, SHARE.title, SHARE.lead, roomy ? 7 : 6.6, 3.2);
  const rowH = u * (roomy ? 6.2 : 5.6);
  const tableY = above(k, src) - u * 5 - rowH * rows;
  return [
    ...top,
    ...head.els,
    ...shareDoughnut(
      k,
      0,
      head.bottom + u * 4,
      W,
      tableY - u * 5 - head.bottom - u * 4,
      roomy ? 2.4 : 2,
    ),
    shareTable(k, 0, tableY, W, rowH),
    src,
  ];
}

// ---------- Pictogram: a ratio made human, and how it differs from group to group.

export const PICTO = {
  header: ['Hartley Schools · Pupil survey', 'Summer 2027'] as const,
  tag: 'Active travel',
  figure: '7 in 10',
  what: 'pupils walk, scoot or cycle to school at least three days a week.',
  filled: 7,
  kicker: 'By year group',
  groups: [
    ['Year 7', 82],
    ['Year 9', 71],
    ['Year 11', 58],
  ] as const,
  source: 'Source: travel survey of 3,400 pupils at 12 schools, May 2027.',
};

/** One person `cell` across from (x, y): a round head over a rounded body, both in the accent (the Bold preset) when
 *  they are in the share, tinted (the Soft one) when not. */
function person(k: Kit, x: number, y: number, cell: number, inShare: boolean): Element[] {
  const head = cell * 0.36;
  const bodyW = cell * 0.66;
  const paint = (kind: 'circle' | 'square', px: number, py: number, w: number, h: number) =>
    inShare
      ? accentShape(k, kind, px, py, w, h, { strokeWidth: 'none', borderRadius: 'full' })
      : k.shape(kind, px, py, w, h, {
          label: '',
          colorPreset: 'soft',
          strokeColor: undefined,
          borderRadius: 'full',
        });
  return [
    paint('circle', x + (cell - head) / 2, y, head, head),
    paint('square', x + (cell - bodyW) / 2, y + head + cell * 0.05, bodyW, cell * 0.5),
  ];
}

/** Ten people `cols` across from (x, y), `w` wide, the first PICTO.filled in the accent and the rest tinted, each as
 *  large as the room allows up to `max`. Returns them and where they end. */
function people(k: Kit, x: number, y: number, w: number, cols: number, max: number) {
  const cell = Math.min(max, w / cols);
  const figure = cell * 0.82;
  const rows = Math.ceil(10 / cols);
  return {
    els: Array.from({ length: 10 }, (_, i) =>
      person(
        k,
        x + (i % cols) * cell + (cell - figure) / 2,
        y + Math.floor(i / cols) * cell,
        figure,
        i < PICTO.filled,
      ),
    ).flat(),
    bottom: y + (rows - 1) * cell + figure * 0.91,
  };
}

/** The groups from `y` to `end`: a kicker, then each under a hairline, its name in bold, a bar filled to its share
 *  (the theme's own, its percentage hidden) and the figure in bold, set right. */
function groupRows(k: Kit, x: number, y: number, w: number, end: number, units: number) {
  const { u } = k;
  const rowsTop = y + u * 6.5;
  const rowH = Math.min(u * 11, (end - rowsTop) / PICTO.groups.length);
  const nameW = w * 0.24;
  const valueW = w * 0.16;
  const barW = w - nameW - valueW - u * 4;
  return [
    kicker(k, x, y, w, PICTO.kicker),
    ...fitRows(k, rowsTop, rowH, units, (size) =>
      PICTO.groups.map(([name, share], i) => {
        const ry = rowsTop + i * rowH;
        const n = block(k, x, 0, nameW - u * 2, name, bold(k, size));
        const ty = ry + (rowH - n.height) / 2;
        const barH = Math.max(u * 2.4, size * u * 0.7);
        return [
          hairline(k, x, ry, w),
          at(k, n, ty),
          k.shape('progress-bar', x + nameW, ry + (rowH - barH) / 2, barW, barH, {
            progress: share,
            progressHidePercent: true,
          }),
          {
            ...at(k, block(k, x + w - valueW, 0, valueW, `${share}%`, bold(k, size)), ty),
            textAlignX: 'right' as const,
          },
        ];
      }),
    ),
  ];
}

/** The kicker, the ratio set as wide as `w` allows (up to `figUnits`) and what it counts in bold. */
function pictoStack(k: Kit, x: number, y: number, w: number, figUnits: number, units: number) {
  const fig = figure(k, x, y + k.u * 6, w, PICTO.figure, figUnits);
  const what = block(k, x, below(k, fig), w, PICTO.what, bold(k, units));
  return { els: [kicker(k, x, y, w, PICTO.tag), fig, what] as Element[], bottom: below(k, what) };
}

/** Pictogram: a header line, a kicker, the ratio set huge, what it counts, ten people with the share in the accent, the share group by group as bars, and the source. */
export function pictogramPage(k: Kit): Element[] {
  const { width: W, height: H } = k.box;
  const { u } = k;
  const shape = shapeOf(k);
  const top = header(k, ...PICTO.header);
  if (shape === 'wide') {
    const colW = W * 0.4;
    const rx = W * 0.48;
    const rw = W - rx;
    const stack = pictoStack(k, 0, u * 14, colW, 22, 4.2);
    const folk = people(k, rx, u * 14, rw, 5, u * 16);
    return [
      ...top,
      ...stack.els,
      dataSource(k, 0, colW, PICTO.source),
      ...folk.els,
      ...groupRows(k, rx, folk.bottom + u * 8, rw, H, 3.2),
    ];
  }
  const src = dataSource(k, 0, W, PICTO.source);
  const end = above(k, src) - u * 4;
  if (shape === 'square') {
    // The ten people in one row, so the groups keep their room.
    const stack = pictoStack(k, 0, u * 12, W, 18, 4);
    const folk = people(k, 0, stack.bottom + u * 5, W, 10, u * 10);
    return [
      ...top,
      ...stack.els,
      ...folk.els,
      ...groupRows(k, 0, folk.bottom + u * 6, W, end, 3),
      src,
    ];
  }
  const roomy = H / u >= 140;
  const stack = pictoStack(k, 0, u * 14, W, roomy ? 26 : 22, roomy ? 4.8 : 4.4);
  const rowsY = end - u * 6.5 - u * (roomy ? 33 : 25);
  // The people fill the room between the words and the groups, five across.
  const room = rowsY - u * 7 - (stack.bottom + u * 6);
  const folk = people(k, 0, stack.bottom + u * 6, W, 5, Math.min(u * 20, room / 2));
  return [
    ...top,
    ...stack.els,
    ...folk.els,
    ...groupRows(k, 0, rowsY, W, end, roomy ? 3.6 : 3.2),
    src,
  ];
}
