// More Highlights infographic layouts (Work Tracker 1742): the one thing to remember from a review with its evidence,
// and news said once and loud. The shared parts are in page-layouts-set-highlights.ts.
import type { Element } from '@livedocuments/document';
import type { Kit } from './page-layout-kit';
import { hairline, muted } from './slide-layout-kit';
import { bold, facts, header, kicker, shapeOf, type } from './page-layout-tall-kit';
import { below, block, fitRows, footBlock, panel } from './page-layouts-set-content';
import { accentPill, figure, largest } from './page-layouts-set-highlights';

// ---------- Key Takeaway: the one thing to remember, what follows from it, and the evidence.

export const TAKEAWAY = {
  header: ['Greenfield Schools · Attendance review', '2026'] as const,
  tag: 'Key takeaway',
  statement: 'Pupils who eat breakfast at school miss half as many days.',
  soWhat: {
    kicker: 'So what',
    line: 'Free breakfast clubs open in all six of our schools from September.',
  },
  evidenceKicker: 'The evidence',
  evidence: [
    ['48%', 'fewer days missed by pupils who come to the club'],
    ['1,240', 'pupils in six schools, followed for a full year'],
    ['62p', 'a breakfast, paid for by the trust'],
  ] as const,
  source: 'Source: Greenfield attendance records, September 2025 to July 2026.',
};

/** The pill, the statement at the largest type up to `max` that ends (with So What under it) above `end`, and So
 *  What: a kicker over the consequence in bold. */
function takeawayStack(
  k: Kit,
  x: number,
  y: number,
  w: number,
  end: number,
  max: number,
  soUnits: number,
  withKicker = true,
): Element[] {
  const { u } = k;
  const pill = accentPill(k, x, y, TAKEAWAY.tag);
  const sy = y + pill.height + u * 4;
  const build = (at: number) => {
    const s = block(k, x, sy, w, TAKEAWAY.statement, bold(k, at));
    const ky = below(k, s) + u * (withKicker ? 6 : 4);
    const ly = withKicker ? ky + u * 5.5 : ky;
    const line = block(k, x, ly, w * 0.92, TAKEAWAY.soWhat.line, bold(k, soUnits));
    return {
      els: [s, ...(withKicker ? [kicker(k, x, ky, w, TAKEAWAY.soWhat.kicker)] : []), line],
      line,
    };
  };
  const at = largest(max, max * 0.6, (units) => below(k, build(units).line) <= end);
  return [pill, ...build(at).els];
}

/** The evidence across a row from `y`: a kicker, a hairline, each figure in bold over what it counts, quieter. */
function evidenceRow(k: Kit, x: number, y: number, w: number, figUnits: number, units: number) {
  const { u } = k;
  const gap = u * 5;
  const n = TAKEAWAY.evidence.length;
  const cw = (w - gap * (n - 1)) / n;
  const cells = TAKEAWAY.evidence.map(([fig, what], i) => {
    const cx = x + i * (cw + gap);
    const f = figure(k, cx, y + u * 8, cw, fig, figUnits);
    return [f, muted(block(k, cx, below(k, f), cw, what, type(k, units)))];
  });
  return [
    kicker(k, x, y, w, TAKEAWAY.evidenceKicker),
    hairline(k, x, y + u * 6, w),
    ...cells.flat(),
  ];
}

/** How tall the evidence row is (its kicker to its longest caption's foot). */
function evidenceHeight(k: Kit, w: number, figUnits: number, units: number) {
  const els = evidenceRow(k, 0, 0, w, figUnits, units);
  return Math.max(...els.map((el) => ('height' in el ? el.y + el.height - k.box.y : 0)));
}

const takeawaySource = (k: Kit, x: number, w: number, units: number) =>
  muted(footBlock(k, x, w, TAKEAWAY.source, type(k, units)));

/** Key Takeaway: a header line, an accent pill, the statement set huge, So What, the evidence as three figures and
 *  the source. */
export function keyTakeawayPage(k: Kit): Element[] {
  const { width: W, height: H } = k.box;
  const { u } = k;
  const shape = shapeOf(k);
  const top = header(k, ...TAKEAWAY.header);
  if (shape === 'wide') {
    // The statement down the left; the evidence a figure to a row down the right.
    const colW = W * 0.56;
    const rx = W * 0.63;
    const rw = W - rx;
    const rowsTop = u * 20.5;
    const rowH = (H - u * 9 - rowsTop) / TAKEAWAY.evidence.length;
    return [
      ...top,
      ...takeawayStack(k, 0, u * 14, colW, H, 8.5, 3.4),
      kicker(k, rx, u * 14, rw, TAKEAWAY.evidenceKicker),
      ...fitRows(k, rowsTop, rowH, 3, (at) =>
        TAKEAWAY.evidence.map(([fig, what], i) => {
          const ry = rowsTop + i * rowH;
          const f = figure(k, rx, ry + u * 2, rw, fig, at * 2);
          return [
            hairline(k, rx, ry, rw),
            f,
            muted(block(k, rx, below(k, f), rw, what, type(k, at * 0.9))),
          ];
        }),
      ),
      takeawaySource(k, rx, rw, 2.2),
    ];
  }
  const square = shape === 'square';
  const roomy = H / u >= 140;
  const figUnits = square ? 5 : 7;
  const capUnits = square ? 2.6 : 2.9;
  const sourceH = u * 7;
  const evY = H - sourceH - evidenceHeight(k, W, figUnits, capUnits) - u * 2;
  return [
    ...top,
    ...takeawayStack(
      k,
      0,
      u * (square ? 12 : 14),
      W,
      evY - u * (square ? 5 : 8),
      square ? 8 : roomy ? 11 : 10,
      square ? 3.2 : 3.8,
      // A square drops the So What kicker, so the statement keeps its size.
      !square,
    ),
    ...evidenceRow(k, 0, evY, W, figUnits, capUnits),
    takeawaySource(k, 0, W, square ? 2.2 : 2.4),
  ];
}

// ---------- Announcement: news, said once and loud.

export const NEWS = {
  header: ['Riverside Library · News', 'April 2027'] as const,
  tag: 'New',
  news: 'Now open on Sundays',
  lead: 'From 4 May the library opens seven days a week, after 1,800 of you asked for it.',
  panelKicker: 'What’s new',
  items: [
    ['Sundays, 10am to 4pm', 'Every Sunday, bank holiday weekends too.'],
    ['A quiet study room', 'Twelve desks with power, free to book online.'],
    ['Story time for under-fives', 'Every Sunday at 11am, no need to book.'],
  ] as const,
  facts: [
    ['From', 'Sunday 4 May'],
    ['Where', '12 Mill Lane'],
    ['Cost', 'Free'],
  ] as const,
};

/** What's new on a soft panel from `y` to `end`: a kicker, then each thing in bold and a line on it, quieter, a
 *  hairline between them, sharing the panel's room. */
function newsPanel(
  k: Kit,
  x: number,
  y: number,
  w: number,
  end: number,
  units: number,
  withLines = true,
): Element[] {
  const { u } = k;
  const pad = u * 4;
  const iw = w - pad * 2;
  const rowsTop = y + pad + u * 7;
  const n = NEWS.items.length;
  const rowH = (end - pad - rowsTop) / n;
  return [
    panel(k, x, y, w, end - y),
    kicker(k, x + pad, y + pad, iw, NEWS.panelKicker),
    ...fitRows(k, rowsTop, rowH, units, (at) =>
      NEWS.items.map(([name, line], i) => {
        const ry = rowsTop + i * rowH;
        const top = Math.min(u * 2.5, rowH * 0.15);
        const t = block(k, x + pad, ry + top, iw, name, bold(k, at));
        return [
          ...(i ? [hairline(k, x + pad, ry, iw)] : []),
          t,
          ...(withLines
            ? [muted(block(k, x + pad, below(k, t) + u * 0.5, iw, line, type(k, at * 0.8)))]
            : []),
        ];
      }),
    ),
  ];
}

/** The pill, the news at the largest type up to `max` that ends (with the lead) above `end`, and the lead (unless
 *  `leadUnits` is 0). Returns them and where they end. */
function newsStack(
  k: Kit,
  x: number,
  y: number,
  w: number,
  end: number,
  max: number,
  leadUnits: number,
) {
  const { u } = k;
  const pill = accentPill(k, x, y, NEWS.tag);
  const ny = y + pill.height + u * 4;
  const build = (at: number) => {
    const t = block(k, x, ny, w, NEWS.news, bold(k, at));
    const l = leadUnits
      ? [muted(block(k, x, below(k, t) + u * 4, w * 0.92, NEWS.lead, type(k, leadUnits)))]
      : [];
    return [t, ...l];
  };
  const at = largest(max, max * 0.55, (units) => below(k, build(units).at(-1)!) <= end);
  const els = build(at);
  return { els: [pill, ...els] as Element[], bottom: below(k, els.at(-1)!) };
}

/** Announcement: a header line, an accent New pill, the news set huge, a lead, what is new on a panel and when,
 *  where and what it costs at the foot. */
export function announcementPage(k: Kit): Element[] {
  const { width: W, height: H } = k.box;
  const { u } = k;
  const shape = shapeOf(k);
  const top = header(k, ...NEWS.header);
  if (shape === 'wide') {
    const colW = W * 0.44;
    const rx = W * 0.5;
    const stack = newsStack(k, 0, u * 14, colW, H - u * 22, 9.5, 3.1);
    return [
      ...top,
      ...stack.els,
      ...newsPanel(k, rx, u * 14, W - rx, H - u * 18, 3.4),
      ...facts(k, 0, H - u * 10, W, NEWS.facts),
    ];
  }
  const square = shape === 'square';
  const roomy = H / u >= 140;
  const factsY = H - u * 10;
  const stack = square
    ? newsStack(k, 0, u * 12, W, H * 0.4, 10, 0)
    : newsStack(k, 0, u * 14, W, H * 0.42, roomy ? 14 : 12.5, roomy ? 3.4 : 3.2);
  return [
    ...top,
    ...stack.els,
    // A square drops the line under each thing, so the things keep their type.
    ...newsPanel(
      k,
      0,
      stack.bottom + u * 6,
      W,
      factsY - u * 8,
      square ? 3.4 : roomy ? 3.8 : 3.5,
      !square,
    ),
    ...facts(k, 0, factsY, W, NEWS.facts),
  ];
}
