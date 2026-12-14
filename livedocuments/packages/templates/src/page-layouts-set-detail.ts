// The Detail infographic layouts, part four (Work Tracker 1748; docs/specs/007-editor/pages-mode.md "Detail
// infographics"): Pros and Cons, one decision weighed, and the set's ids and catalogue entries, each with the whenToUse
// an assistant reads.
import type { Element } from '@livedocuments/document';
import { kit, type Kit } from './page-layout-kit';
import { hairline, muted } from './slide-layout-kit';
import { bold, header, shapeOf, type } from './page-layout-tall-kit';
import { below, block } from './page-layouts-set-content';
import { accentPill, largest } from './page-layouts-set-highlights';
import { spread } from './page-layouts-set-time-2';
import {
  detailIntro,
  featureMatrixPage,
  footLine,
  mark,
  pricingPage,
} from './page-layouts-set-detail-2';
import { swotPage, versusPage } from './page-layouts-set-detail-3';
import { personaPage, specSheetPage } from './page-layouts-set-detail-4';
import type { PageLayout } from './page-layouts';

// ---------- Pros and Cons: one decision weighed, the call first.

export const PROS_CONS = {
  header: ['Calder Design · Team vote', 'Decide by 30 May'] as const,
  title: 'Should we move to a four-day week?',
  lead: 'Twelve of us, one studio, and clients who expect us five days a week.',
  call: 'Our call: yes, for six months',
  why: 'The gains outweigh the costs, as long as one of us covers each Friday.',
  sides: [
    [
      '4 for',
      'check',
      [
        ['Rested people', 'Fewer sick days in every trial we read'],
        ['Easier hiring', 'Our next two roles, filled faster'],
        ['Deeper work', 'Meetings squeezed into four days'],
        ['The same pay', 'No one takes a cut to join in'],
      ],
    ],
    [
      '3 against',
      'x',
      [
        ['Friday clients', 'Someone must still answer on Fridays'],
        ['Tighter weeks', 'Less slack before each deadline'],
        ['Holiday cover', 'Harder to cover with fewer days'],
      ],
    ],
  ] as const,
  foot: 'Trial from July · we review it together in December',
};

/** The largest a side's tally is set at `units` that keeps it to one line across `w`. */
function tallyUnits(k: Kit, s: number, w: number, units: number) {
  const tally = PROS_CONS.sides[s]![0];
  const one = (a: number) => block(k, 0, 0, w, 'X', bold(k, a)).height;
  const fits = (a: number) => block(k, 0, 0, w, tally, bold(k, a)).height <= one(a) + 1;
  return [1.9, 1.7, 1.5, 1.3].map((f) => units * f).find(fits) ?? units * 1.3;
}

/** One side's tally and its points from (x, y) across `w`, `gap` between points: the tally in bold display type (the
 *  case against quieter) at `tallyAt`, then each point over a hairline, a tick or cross beside its name in bold and a
 *  quiet line, each point `pitch` tall where given so the rows keep one rhythm. Returns them, where they end and its
 *  tallest point. */
function side(
  k: Kit,
  s: number,
  x: number,
  y: number,
  w: number,
  units: number,
  gap: number,
  tallyAt: number,
  pitch?: number,
) {
  const { u } = k;
  const [tally, icon, points] = PROS_CONS.sides[s]!;
  const t = block(k, x, y, w, tally, bold(k, tallyAt));
  const els: Element[] = [s === 0 ? t : muted(t)];
  let py = below(k, t) + u * 2;
  const d = u * units * 1.05;
  const tx = x + d + u * 2.5;
  let tallest = 0;
  points.forEach(([name, line], i) => {
    const nm = block(k, tx, py + u * 1.8, x + w - tx, name, bold(k, units));
    const l = muted(block(k, tx, below(k, nm), x + w - tx, line, type(k, units * 0.85)));
    els.push(
      hairline(k, x, py, w),
      mark(k, x, py + u * 1.8 + (u * units * 1.25 - d) / 2, d, icon),
      nm,
      l,
    );
    tallest = Math.max(tallest, below(k, l) - py);
    const next = pitch === undefined ? below(k, l) : Math.max(below(k, l), py + pitch);
    py = next + (i < points.length - 1 ? gap : 0);
  });
  return { els, end: py, tallest };
}

/** The call in an accent pill and why in bold, from (x, y) across `w`. Returns them and where they end. */
function call(k: Kit, x: number, y: number, w: number, units: number) {
  const { u } = k;
  const label = PROS_CONS.call.toUpperCase();
  // The pill as large as fits `w`, never past it into the sides beside it.
  const size = [2.7, 2.4, 2.1, 1.9].find((a) => accentPill(k, x, y, label, a).width <= w) ?? 1.9;
  const pill = accentPill(k, x, y, label, size);
  const why = block(k, x, y + pill.height + u * 2.5, w, PROS_CONS.why, bold(k, units));
  return { els: [pill, why] as Element[], end: below(k, why) };
}

/** Pros and Cons: a header line, the question as the title and a lead, the call in an accent pill and why in bold, the
 *  case for and the case against side by side, each its tally set large over its points, and what happens next at the
 *  foot; a landscape page sets the question, call and foot down the left and the two sides down the right, a square the
 *  question and the call across the top and the two sides under them. */
export function prosConsPage(k: Kit): Element[] {
  const { width: W, height: H } = k.box;
  const { u } = k;
  const shape = shapeOf(k);
  const top = header(k, ...PROS_CONS.header);
  const square = shape === 'square';
  const wide = shape === 'wide';
  // A square sets the question and the call side by side across the top and the two sides under them across the page,
  // so each point's name keeps to a line; a landscape page sets the question, call and foot down the left.
  const lw = wide ? W * 0.34 : square ? W * 0.5 : W;
  const head = detailIntro(k, lw, PROS_CONS.title, PROS_CONS.lead);
  const foot = footLine(k, 0, wide ? lw : W, PROS_CONS.foot);
  const cx = square ? lw + u * 6 : 0;
  const cw0 = square ? W - cx : lw;
  const cy = square ? u * 12 : head.bottom + u * 5;
  const callAt = (a: number) => call(k, cx, cy, cw0, a);
  const c = wide
    ? callAt(largest(3.6, 2.4, (a) => callAt(a).end <= foot.top - u * 4))
    : callAt(square ? 3 : 4);
  const rx = wide ? lw + u * 7 : 0;
  const rw = W - rx;
  const y0 = wide ? u * 11 : square ? Math.max(head.bottom, c.end) + u * 2.5 : c.end + u * 7;
  const end = wide ? H : foot.top - u * 4;
  const colGap = u * 6;
  const cw = (rw - colGap) / 2;
  const minGap = u * (square ? 1 : 1.5);
  // Both tallies at one size and every point at one pitch, so the two sides' rows start and run level.
  const both = (units: number, gap: number) => {
    const tallyAt = Math.min(tallyUnits(k, 0, cw, units), tallyUnits(k, 1, cw, units));
    const at = (pitch?: number) =>
      [0, 1].map((s) => side(k, s, rx + s * (cw + colGap), y0, cw, units, gap, tallyAt, pitch));
    return at(Math.max(...at().map((sd) => sd.tallest)));
  };
  const max = shape === 'tall' ? (H / u >= 140 ? 4.2 : 3.9) : 3.5;
  const units = largest(max, 2, (a) => both(a, minGap).every((sd) => sd.end <= end));
  const used = both(units, minGap)[0]!.end;
  const gap = spread(end - y0, used - y0, PROS_CONS.sides[0][2].length - 1, minGap);
  return [...top, ...head.els, ...c.els, ...both(units, gap).flatMap((sd) => sd.els), ...foot.els];
}

// ---------- The set.

export type DetailSetLayoutId =
  'pricing-tiers' | 'feature-matrix' | 'versus' | 'swot' | 'persona' | 'spec-sheet' | 'pros-cons';

export const DETAIL_SET_LAYOUTS: readonly PageLayout[] = [
  {
    id: 'pricing-tiers',
    category: 'detail',
    label: 'Pricing Plans',
    description: 'Three plans with prices, the one most pick solid in the accent across the page',
    whenToUse:
      'Plans with prices to pick from. Not ticks across plans (Feature Matrix). Fill title, 3 plans, prices.',
    build: (b) => pricingPage(kit(b)),
  },
  {
    id: 'feature-matrix',
    category: 'detail',
    label: 'Feature Matrix',
    description: 'One table of features across three plans in ticks and crosses, the pick washed',
    whenToUse:
      'Features across plans in ticks. Not plans sold on price (Pricing Plans). Fill title, lead, table.',
    build: (b) => featureMatrixPage(kit(b)),
  },
  {
    id: 'versus',
    category: 'detail',
    label: 'Versus',
    description: 'Two things head to head: the score between their names, five points down a spine',
    whenToUse:
      'Two things point by point; right wins 2 to 5. Not three options (Feature Matrix). Fill names, points.',
    build: (b) => versusPage(kit(b)),
  },
  {
    id: 'swot',
    category: 'detail',
    label: 'SWOT',
    description: 'Strengths, weaknesses, opportunities and threats, the one that matters solid',
    whenToUse:
      'A SWOT before a plan. Not effort against impact (Design). Fill title, lead, 3 points a quadrant.',
    build: (b) => swotPage(kit(b)),
  },
  {
    id: 'persona',
    category: 'detail',
    label: 'Persona',
    description: 'One person: a portrait, their words set large, their goals and frustrations',
    whenToUse:
      'The one person a product is for. Not a team (Closing). Fill name, role, quote, goals, frustrations.',
    build: (b) => personaPage(kit(b)),
  },
  {
    id: 'spec-sheet',
    category: 'detail',
    label: 'Spec Sheet',
    description:
      'One product up close: a picture, the figure that sells it and eight specifications',
    whenToUse:
      'One product’s specs. Not options compared (Versus). Fill name, lead, the key figure, 8 specs.',
    build: (b) => specSheetPage(kit(b)),
  },
  {
    id: 'pros-cons',
    category: 'detail',
    label: 'Pros and Cons',
    description: 'One decision: the call in an accent pill, then the case for and against, tallied',
    whenToUse:
      'One decision’s case for and against. Not two options (Versus). Fill question, call, 4 for, 3 against.',
    build: (b) => prosConsPage(kit(b)),
  },
];
