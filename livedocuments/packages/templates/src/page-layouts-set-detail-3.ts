// The Detail infographic layouts, part two (Work Tracker 1748; docs/specs/007-editor/pages-mode.md "Detail
// infographics"): Versus, two things head to head, and SWOT, where a plan starts.
import type { Element, TextElement } from '@livedocuments/document';
import type { Kit } from './page-layout-kit';
import {
  accentDot,
  accentShape,
  hairline,
  muted,
  onAccent,
  onAccentQuiet,
  outlined,
  tinted,
} from './slide-layout-kit';
import { bold, header, kicker, shapeOf, type } from './page-layout-tall-kit';
import { below, block } from './page-layouts-set-content';
import { figure, largest } from './page-layouts-set-highlights';
import { spread, wordsFit } from './page-layouts-set-time-2';
import { detailIntro, footLine, placeAt } from './page-layouts-set-detail-2';

// ---------- Versus: two things set against each other point by point.

export const VERSUS = {
  header: ['Calder Energy Advice · Home heating', '2026 prices'] as const,
  title: 'The heat pump wins on all but the price',
  lead: 'A three-bedroom semi, fitted this year, with the £7,500 grant off the heat pump.',
  names: ['Gas boiler', 'Heat pump'] as const,
  score: '1 : 4',
  // Each point: its name, the left side's value, the right side's, and which side wins it (0 left, 1 right).
  points: [
    ['Price, fitted', '£2,800', '£5,000', 0],
    ['Running cost a year', '£1,150', '£820', 1],
    ['Carbon a year', '2.9 tonnes', '0.8 tonnes', 1],
    ['Lasts for', '12 years', '20 years', 1],
    ['If gas prices rise', 'Bills go up', 'Bills hold', 1],
  ] as const,
  verdict: 'Over twelve years the heat pump saves about £4,000 and 25 tonnes of carbon.',
};

/** The two names either side of the score set large, across `w` from (x, y). Returns them and where they end. */
function scoreLine(k: Kit, x: number, y: number, w: number, units: number) {
  const { u } = k;
  const mid = w * 0.34;
  const side = (w - mid) / 2 - u * 2;
  const score = figure(k, x + side + u * 2, y, mid, VERSUS.score, units * 3);
  const centred = { ...score, textAlignX: 'center' as const };
  const nameAt = (label: string, nx: number, right: boolean) => {
    const el = block(k, nx, 0, side, label, {
      ...bold(k, units * 1.3),
      textAlignX: right ? 'right' : 'left',
      textAlignY: 'bottom',
    });
    // Level with the score's foot, so the three read as one line.
    return placeAt(k, el, below(k, score) - el.height - u * 1);
  };
  return {
    els: [
      nameAt(VERSUS.names[0], x, true),
      centred,
      nameAt(VERSUS.names[1], x + w - side, false),
    ] as Element[],
    end: below(k, score),
  };
}

/** The points from `y` across `w`, `gap` between rows: each over a hairline, its name in the middle (bold, quieter),
 *  the left value set right and the right value set left, the winner's in bold with an accent dot beside it on the
 *  spine's side, the loser's quieter. Returns them and where they end. */
function pointRows(k: Kit, x: number, y: number, w: number, units: number, gap: number) {
  const { u } = k;
  const mid = w * 0.3;
  const side = (w - mid) / 2 - u * 4;
  const rx = x + w - side;
  const els: Element[] = [];
  const dots: Element[] = [];
  let ry = y;
  VERSUS.points.forEach(([point, left, right, winner]) => {
    const value = (label: string, vx: number, won: boolean, alignRight: boolean) => {
      const el = block(k, vx, ry + u * 2, side, label, {
        ...(won ? bold(k, units * 1.15) : type(k, units * 1.15)),
        textAlignX: alignRight ? 'right' : 'left',
      });
      return won ? el : muted(el);
    };
    const l = value(left, x, winner === 0, true);
    const r = value(right, rx, winner === 1, false);
    const p = muted(
      block(k, x + side + u * 4, ry + u * 2, mid, point, {
        ...bold(k, units * 0.8),
        textAlignX: 'center',
      }),
    );
    const h = Math.max(l.height, r.height, p.height);
    els.push(hairline(k, x, ry, w), l, p, r);
    // The winner's dot in the gap on its side of the spine, level with its value's first line.
    const lineH = u * units * 1.15 * 1.25;
    dots.push(accentDot(k, winner === 1 ? rx - u * 3.2 : x + side + u * 1, ry + u * 2, lineH));
    ry += u * 2 + h + gap;
  });
  return { els: [...els, ...dots], end: ry - gap };
}

/** Versus: a header line, the title (who wins and the catch) and a lead, the two names either side of the score, five
 *  points down a spine and the verdict at the foot; a square and a landscape page set the title, lead and verdict down the
 *  left and the score and points down the right. */
export function versusPage(k: Kit): Element[] {
  const { width: W, height: H } = k.box;
  const { u } = k;
  const shape = shapeOf(k);
  const top = header(k, ...VERSUS.header);
  // A square sets its points beside the title too, so the rows keep their size.
  const wide = shape !== 'tall';
  const lw = wide ? W * (shape === 'square' ? 0.36 : 0.32) : W;
  const head = detailIntro(k, lw, VERSUS.title, VERSUS.lead);
  const foot = footLine(k, 0, lw, VERSUS.verdict, true);
  const rx = wide ? lw + u * 7 : 0;
  const rw = W - rx;
  const y0 = wide ? u * 11 : head.bottom + u * 5;
  const end = wide ? H : foot.top - u * 4;
  const minGap = u * 1.5;
  const at = (units: number, gap: number) => {
    const s = scoreLine(k, rx, y0 + u * 2, rw, units);
    const rows = pointRows(k, rx, s.end + u * 4, rw, units, gap);
    return { els: [...s.els, ...rows.els], end: rows.end, rowsTop: s.end + u * 4 };
  };
  const max = shape === 'tall' ? (H / u >= 140 ? 4.2 : 3.9) : 3.6;
  const whole = (els: readonly Element[]) => els.every((el) => el.type !== 'text' || wordsFit(el));
  const units = largest(max, 2.2, (a) => {
    const laid = at(a, minGap);
    return laid.end <= end && whole(laid.els);
  });
  const used = at(units, minGap);
  const gap = spread(end - used.rowsTop, used.end - used.rowsTop, VERSUS.points.length - 1, minGap);
  return [...top, ...head.els, ...at(units, gap).els, ...foot.els];
}

// ---------- SWOT: strengths, weaknesses, opportunities and threats.

type Quadrant = readonly [string, string, string, readonly string[]];

export const SWOT = {
  header: ['Hollins Bakery · A second shop?', 'Spring 2027'] as const,
  title: 'The new station is our chance; one baker is our risk',
  lead: 'Where we stand before we sign a lease on Castle Street.',
  columns: ['Helpful', 'Harmful'] as const,
  // Each quadrant: its letter, its name, inside or outside the business, and its points.
  quadrants: [
    [
      'S',
      'Strengths',
      'Inside',
      ['Queues out the door every Saturday', 'Ovens with room to spare', 'A name the town knows'],
    ],
    [
      'W',
      'Weaknesses',
      'Inside',
      [
        'One head baker, and no cover',
        'Cash tied up in the first shop',
        'No one to run a second shop',
      ],
    ],
    [
      'O',
      'Opportunities',
      'Outside',
      [
        'The new station: 4,000 commuters a day',
        'No café on Castle Street yet',
        'Cafés asking for our bread',
      ],
    ],
    [
      'T',
      'Threats',
      'Outside',
      [
        'A chain opening at the retail park',
        'Flour up 30% in a year',
        'Rents rising on the high street',
      ],
    ],
  ] as readonly Quadrant[],
  // The quadrant the title names: solid in the accent.
  lead_quadrant: 2,
};

/** The largest a quadrant's letter is set, in units: under the smallest title a Detail page sets (6 on a landscape page). */
const LETTER_MAX = 5.6;

/** A quadrant's words from (x, y) across `w` at `units`: its letter in display type with inside or outside level with
 *  it at the right, its name in bold and its points, quieter, each over a hairline (none on the accent). Returns them
 *  and where they end. */
function quadrantWords(
  k: Kit,
  i: number,
  x: number,
  y: number,
  w: number,
  units: number,
  inline = false,
  gap = k.u * (inline ? 0.5 : 0.8),
) {
  const { u } = k;
  const [letter, name, where, points] = SWOT.quadrants[i]!;
  const solid = i === SWOT.lead_quadrant;
  const ink = <E extends Element>(el: E) => (solid ? onAccent(el) : el);
  const quiet = <E extends Element>(el: E) => (solid ? onAccentQuiet(el) : muted(el));
  // Inline (a square, a landscape page): the letter in a column of its own at the left, and inside or outside, the name
  // and the points beside it, so the quadrant's width carries the words its height can't.
  // The letter stays under the page's title in size, so the title is the page's heading (its `title` slot).
  const letterUnits = Math.min(units * (inline ? 2.4 : 3), LETTER_MAX);
  const lw = inline ? letterUnits * u * 1.6 : w * 0.5;
  const lt = ink(block(k, x, y, lw, letter, bold(k, letterUnits)));
  const cx = inline ? x + lw + u * 1.5 : x;
  const cw = x + w - cx;
  // Inline, inside or outside over the name; otherwise at the quadrant's top right.
  const wh = (
    inline ? kicker(k, cx, y, cw, where) : kicker(k, x + w * 0.5, y + u * 1, w * 0.5, where, true)
  ) as TextElement;
  const nm = inline
    ? ink(block(k, cx, below(k, wh), cw, name, bold(k, units * 1.1)))
    : ink(block(k, x, below(k, lt), w, name, bold(k, units * 1.1)));
  const els: Element[] = [lt, solid ? onAccentQuiet(wh) : wh, nm];
  const start = below(k, nm) + u * (inline ? 1.2 : 1.5);
  let py = start;
  points.forEach((point, n) => {
    const p = quiet(block(k, cx, py + u * (inline ? 0.6 : 1), cw, point, type(k, units * 0.9)));
    if (!solid) els.push(hairline(k, cx, py, cw));
    els.push(p);
    py = below(k, p) + (n < points.length - 1 ? gap : 0);
  });
  return { els, end: Math.max(py, below(k, lt)), start };
}

/** A quadrant as a band across the page (a square): its letter, then inside or outside over its name, then its three
 *  points side by side, each over a hairline (none on the accent). Returns them and where they end. */
function bandWords(k: Kit, i: number, x: number, y: number, w: number, units: number) {
  const { u } = k;
  const [letter, name, where, points] = SWOT.quadrants[i]!;
  const solid = i === SWOT.lead_quadrant;
  const ink = <E extends Element>(el: E) => (solid ? onAccent(el) : el);
  const quiet = <E extends Element>(el: E) => (solid ? onAccentQuiet(el) : muted(el));
  const letterUnits = Math.min(units * 2.4, LETTER_MAX);
  const lw = letterUnits * u * 1.4;
  const nw = w * 0.22;
  const lt = ink(block(k, x, y, lw, letter, bold(k, letterUnits)));
  const wh = kicker(k, x + lw + u * 1.5, y, nw, where) as TextElement;
  const nm = ink(block(k, x + lw + u * 1.5, below(k, wh), nw, name, bold(k, units * 1.1)));
  const els: Element[] = [lt, solid ? onAccentQuiet(wh) : wh, nm];
  const px = x + lw + u * 1.5 + nw + u * 3;
  const colGap = u * 3;
  const pw = (x + w - px - colGap * (points.length - 1)) / points.length;
  let end = Math.max(below(k, lt), below(k, nm));
  points.forEach((point, n) => {
    const cx = px + n * (pw + colGap);
    const p = quiet(block(k, cx, y + u * 1.2, pw, point, type(k, units * 0.9)));
    if (!solid) els.push(hairline(k, cx, y, pw));
    els.push(p);
    end = Math.max(end, below(k, p));
  });
  return { els, end, start: end };
}

const QUADRANT_TONE = (k: Kit, i: number, x: number, y: number, w: number, h: number): Element =>
  i === SWOT.lead_quadrant
    ? accentShape(k, 'square', x, y, w, h, { borderRadius: 'md', strokeWidth: 'none' })
    : i === 0
      ? tinted(k, 'square', x, y, w, h, { borderRadius: 'md' })
      : outlined(k, 'square', x, y, w, h, { borderRadius: 'md', strokeWidth: 'medium' });

/** SWOT: a header line, the title (the call the SWOT leads to) and a lead, Helpful and Harmful over two columns, and
 *  four quadrants, each its letter in display type, inside or outside, its name and three points; the quadrant the title
 *  names solid in the accent, Strengths tinted, the rest outlined. A landscape page sets the title and lead down the
 *  left and the quadrants down the right; a square sets the four as bands down the page. */
export function swotPage(k: Kit): Element[] {
  const { width: W, height: H } = k.box;
  const { u } = k;
  const shape = shapeOf(k);
  const top = header(k, ...SWOT.header);
  const wide = shape === 'wide';
  const lw = wide ? W * 0.3 : W;
  const head = detailIntro(k, lw, SWOT.title, SWOT.lead);
  const gx = wide ? lw + u * 6 : 0;
  const gw = W - gx;
  const square = shape === 'square';
  const colsY = wide ? u * 11 : head.bottom + u * (square ? 4 : 5);
  const gap = u * (square ? 1.8 : 3);
  // A square sets the four as bands down the page, each its points side by side, and drops Helpful and Harmful over the
  // columns it no longer has; inside or outside still names each.
  const qw = square ? gw : (gw - gap) / 2;
  const qy = colsY + (square ? 0 : u * 6);
  const qh = square ? (H - qy - gap * 3) / 4 : (H - qy - gap) / 2;
  const pad = u * (square ? 2 : shape === 'wide' ? 3 : 3.5);
  const qx = (i: number) => (square ? 0 : gx + (i % 2) * (qw + gap));
  const qTop = (i: number) => qy + (square ? i : Math.floor(i / 2)) * (qh + gap);
  const at = (units: number, g?: number) =>
    SWOT.quadrants.map((_, i) =>
      square
        ? bandWords(k, i, qx(i) + pad, qTop(i) + pad, qw - pad * 2, units)
        : quadrantWords(k, i, qx(i) + pad, qTop(i) + pad, qw - pad * 2, units, shape !== 'tall', g),
    );
  const max = shape === 'tall' ? (H / u >= 140 ? 4 : 3.7) : 3.5;
  const floor = (i: number) => qTop(i) + qh - pad;
  const units = largest(max, 1.6, (a) =>
    at(a).every(
      (q, i) => q.end <= floor(i) && q.els.every((el) => el.type !== 'text' || wordsFit(el)),
    ),
  );
  // The points spread down each quadrant, the same gap in all four, so no quadrant ends in a hole.
  const minGap = u * (shape === 'tall' ? 0.8 : 0.5);
  const laid = at(units, minGap);
  const g = Math.min(
    ...laid.map((q, i) =>
      spread(floor(i) - q.start, q.end - q.start, SWOT.quadrants[i]![3].length - 1, minGap),
    ),
    u * 4,
  );
  const shapes = SWOT.quadrants.map((_, i) => QUADRANT_TONE(k, i, qx(i), qTop(i), qw, qh));
  const heads = (square ? [] : SWOT.columns).map((c, i) =>
    kicker(k, gx + i * (qw + gap) + pad, colsY, qw - pad, c),
  );
  return [...top, ...head.els, ...heads, ...shapes, ...at(units, g).flatMap((q) => q.els)];
}
