// The Design infographic layouts built for Work Tracker 1747 (docs/specs/007-editor/pages-mode.md "Design
// infographics"): the pages that show how ideas relate, each a framework drawn as one big picture whose look is the
// point (a priority matrix, three qualities meeting, a scale between two poles, an organisation, a hub and its spokes, a
// strategy's pillars, a pyramid of levels), led by the one part the diagram is about. Pure builders on the page kit, the
// tall-page parts (page-layout-tall-kit.ts), the Content set's stacking parts and the shared shape parts of
// slide-layout-kit.ts, laid out in units of the page's short side, so a tall page, a square and a landscape page each
// get their own arrangement; never shared with a slide builder. The accent (the Bold preset) is on the one part only;
// words over it are near white. This file holds the set's shared parts, Priority Matrix and Sweet Spot; -design-3.ts
// and -design-4.ts the rest, -design.ts the catalogue.
import type { Element, ShapeElement, TextElement } from '@livedocuments/document';
import type { Kit } from './page-layout-kit';
import {
  accentShape,
  hairline,
  muted,
  onAccent,
  onAccentQuiet,
  outlined,
  tinted,
} from './slide-layout-kit';
import { bold, facts, header, shapeOf, type } from './page-layout-tall-kit';
import { below, block, intro, stackedFacts } from './page-layouts-set-content';
import { accentPill, figure, largest } from './page-layouts-set-highlights';

/** The title set large and the quiet lead under a page's header line, from (x, 11 units down), `w` wide. A square sets
 *  its title a step smaller; a page clearly taller than A4's content a step larger. */
export function designIntro(k: Kit, w: number, title: string, lead: string, x = 0) {
  const { u } = k;
  const shape = shapeOf(k);
  const roomy = k.box.height / u >= 140;
  const units = shape === 'tall' ? (roomy ? 7.6 : 7) : shape === 'square' ? 6.2 : 6;
  return intro(k, x, u * 11, w, title, units, lead, shape === 'tall' ? 3.5 : 3.2);
}

/** The title alone, as a square sets it (it drops the lead so the diagram keeps its size). */
export function designTitle(k: Kit, w: number, title: string) {
  const t = block(k, 0, k.u * 11, w, title, bold(k, 6.2));
  return { els: [t] as Element[], bottom: below(k, t) };
}

/** A text moved so its box's top sits `y` down the box. */
export const placed = <E extends Element>(k: Kit, el: E, y: number): E => ({
  ...el,
  y: Math.round(k.box.y + y),
});

/** Where a landscape page's left column starts its three stacked facts, so they end at the page's foot. */
export const factsColumnTop = (k: Kit) => k.box.height - k.u * 36.5;

/** The three ways a framework's part is drawn: solid in the accent (the part it is about), tinted in the Soft colour,
 *  or outlined by a hairline (the part to avoid or still to come). */
export type PartTone = 'accent' | 'tint' | 'outline';

/** A part's panel at (x, y), `w` by `h`, in its tone, rounded. */
export function partPanel(
  k: Kit,
  tone: PartTone,
  x: number,
  y: number,
  w: number,
  h: number,
): ShapeElement {
  if (tone === 'accent')
    return accentShape(k, 'square', x, y, w, h, { borderRadius: 'md', strokeWidth: 'none' });
  if (tone === 'tint') return tinted(k, 'square', x, y, w, h, { borderRadius: 'md' });
  return outlined(k, 'square', x, y, w, h, { borderRadius: 'md', strokeWidth: 'medium' });
}

/** Words on a part in its tone: near white on the accent (quieter where `quiet`), the theme's ink elsewhere (the
 *  quieter ink where `quiet`). */
export function partInk<E extends Element>(tone: PartTone, el: E, quiet = false): E {
  if (tone === 'accent') return quiet ? onAccentQuiet(el) : onAccent(el);
  return quiet ? muted(el) : el;
}

// ---------- Priority Matrix: ideas sorted by the good they do and the work they take.

export const MATRIX = {
  header: ['Riverside Food Bank', 'Volunteer ideas'] as const,
  title: 'Start with the two quick wins',
  lead: 'Forty-two ideas from the March meeting, sorted by the good they do and the work they take.',
  work: ['Less work', 'More work'] as const,
  good: ['More good', 'Less good'] as const,
  // Top left, top right, bottom left, bottom right: each its name, what to do with it and two ideas.
  quadrants: [
    ['Quick wins', 'Do these first', 'Text reminders for collections', 'An online rota sign-up'],
    ['Big bets', 'Plan them properly', 'A second warehouse', 'A refrigerated van'],
    ['Fill-ins', 'When there is time', 'Relabel the shelves', 'New aprons for the counter'],
    ['Money pits', 'Not for now', 'Our own phone app', 'A full rebrand'],
  ] as const,
  facts: [
    ['Ideas in', '42'],
    ['Quick wins', '2'],
    ['Decided', '12 March'],
  ] as const,
};

const QUADRANT_TONES: readonly PartTone[] = ['accent', 'tint', 'tint', 'outline'];

/** A small label in tracked capitals, the quieter ink, `w` wide, its box as tall as its words (an axis's end). */
function axisLabel(k: Kit, x: number, y: number, w: number, label: string, right = false) {
  return muted(
    block(k, x, y, w, label, {
      ...bold(k, 2.3),
      textCase: 'upper',
      letterSpacing: 0.12,
      ...(right ? { textAlignX: 'right' as const } : {}),
    }),
  );
}

/** A quadrant at (x, y), `w` by `h`, at type `a`: its name in bold capitals and what to do with it at the top, its two
 *  ideas in bold under them. Whether they fit inside it. */
function quadrant(k: Kit, i: number, x: number, y: number, w: number, h: number, a: number) {
  const { u } = k;
  const [name, hint, ...ideas] = MATRIX.quadrants[i]!;
  const tone = QUADRANT_TONES[i]!;
  const pad = u * 3.2;
  const tw = w - pad * 2;
  const nm = block(k, x + pad, y + pad, tw, name, {
    ...bold(k, a * 1.25),
    textCase: 'upper',
    letterSpacing: 0.04,
  });
  const hn = block(k, x + pad, below(k, nm), tw, hint, type(k, a * 0.85));
  // The ideas follow the hint at one step, the same in every quadrant, so the four read as one grid.
  let at = below(k, hn) + u * 2.6;
  const rows: TextElement[] = [];
  for (const idea of ideas) {
    const el = block(k, x + pad, at, tw, idea, bold(k, a));
    rows.push(el);
    at = below(k, el) + u * 1.2;
  }
  const end = at - u * 1.2;
  const quietIdeas = tone === 'outline';
  return {
    els: [
      partPanel(k, tone, x, y, w, h),
      partInk(tone, nm),
      partInk(tone, hn, true),
      ...rows.map((r) => partInk(tone, r, quietIdeas)),
    ] as Element[],
    fits: end <= y + h - pad,
  };
}

/** The matrix in (x, y, w, h): the work along the top, the good down the left (a narrow gutter), four quadrants two by
 *  two, their type as large as every quadrant's words allow. */
function matrixGrid(k: Kit, x: number, y: number, w: number, h: number): Element[] {
  const { u } = k;
  const gutter = u * 11;
  const gap = u * 2.4;
  const headH = u * 5;
  const qx = x + gutter;
  const qy = y + headH;
  const qw = (w - gutter - gap) / 2;
  const qh = (h - headH - gap) / 2;
  const at = (i: number) => [qx + (i % 2) * (qw + gap), qy + Math.floor(i / 2) * (qh + gap)];
  const a = largest(4.4, 2.4, (units) =>
    [0, 1, 2, 3].every((i) => quadrant(k, i, at(i)[0]!, at(i)[1]!, qw, qh, units).fits),
  );
  const els: Element[] = [
    axisLabel(k, qx, y, qw, MATRIX.work[0]),
    axisLabel(k, qx + qw + gap, y, qw, MATRIX.work[1], true),
  ];
  MATRIX.good.forEach((label, r) => {
    const el = axisLabel(k, x, 0, gutter - u * 2, label);
    els.push(placed(k, el, qy + r * (qh + gap) + (qh - el.height) / 2));
  });
  for (let i = 0; i < 4; i += 1) els.push(...quadrant(k, i, at(i)[0]!, at(i)[1]!, qw, qh, a).els);
  return els;
}

/** Priority Matrix: a header line, the title and a lead, the four quadrants filling the page (Quick Wins solid in the
 *  accent), and three labelled facts. A square drops the lead and the facts; a landscape page sets the title, lead and
 *  facts down the left. */
export function matrixPage(k: Kit): Element[] {
  const { width: W, height: H } = k.box;
  const { u } = k;
  const shape = shapeOf(k);
  const els: Element[] = [...header(k, ...MATRIX.header)];
  if (shape === 'wide') {
    const cw = W * 0.3;
    const head = designIntro(k, cw, MATRIX.title, MATRIX.lead);
    const gx = cw + u * 7;
    return [
      ...els,
      ...head.els,
      ...stackedFacts(k, 0, factsColumnTop(k), cw, MATRIX.facts, H),
      ...matrixGrid(k, gx, u * 11, W - gx, H - u * 11),
    ];
  }
  if (shape === 'square') {
    const head = designTitle(k, W, MATRIX.title);
    const gy = head.bottom + u * 5;
    return [...els, ...head.els, ...matrixGrid(k, 0, gy, W, H - gy)];
  }
  const head = designIntro(k, W, MATRIX.title, MATRIX.lead);
  const factsY = H - u * 10;
  const gy = head.bottom + u * 6;
  return [
    ...els,
    ...head.els,
    ...matrixGrid(k, 0, gy, W, factsY - u * 9 - gy),
    ...facts(k, 0, factsY, W, MATRIX.facts),
  ];
}

// ---------- Sweet Spot: where three qualities meet, and the one thing that has all three.

export const SWEET = {
  header: ['Ashby Careers Service', 'Finding your path'] as const,
  title: 'Find the work only you can do',
  lead: 'Where what you enjoy, what you are good at and what people will pay for all meet.',
  // Top left, top right, bottom: each quality and a line on it.
  circles: [
    ['What you enjoy', 'Time flies when you do it'],
    ['What you are good at', 'Friends ask you for help with it'],
    ['What people pay for', 'Jobs posted near you this month'],
  ] as const,
  spot: 'YOUR NEXT JOB',
  figure: [
    '3 in 4',
    'people we advised last year found work in their sweet spot within six months',
  ] as const,
};

// How far apart the circles' centres sit, as a share of their radius, and the drawn set's size in radii.
const VENN_SPACING = 1;
const VENN_W = 2 + VENN_SPACING;
const VENN_H = 2 + VENN_SPACING * 0.866;
// How far from its circle's centre each quality is set, away from the other two, as a share of the radius.
const LABEL_REACH = 0.46;

/** A name in bold over a line in the quieter ink, centred on (cx, cy), `w` wide, at `units`. */
function centredPair(
  k: Kit,
  cx: number,
  cy: number,
  w: number,
  name: string,
  line: string,
  units: number,
) {
  const centre = { textAlignX: 'center' as const };
  const n = block(k, cx - w / 2, 0, w, name, { ...bold(k, units), ...centre });
  const l = block(k, cx - w / 2, 0, w, line, { ...type(k, units * 0.78), ...centre });
  const top = cy - (n.height + l.height) / 2;
  return {
    els: [placed(k, n, top), muted(placed(k, l, top + n.height))] as Element[],
    height: n.height + l.height,
  };
}

/** Three tinted circles meeting in (x, y, w, h), as large as it holds: each quality in the part of its circle the
 *  other two leave, and the one thing in an accent pill where all three meet. */
function venn(k: Kit, x: number, y: number, w: number, h: number): Element[] {
  const r = Math.min(w / VENN_W, h / VENN_H);
  const s = r * VENN_SPACING;
  const cx = x + w / 2;
  const top = y + (h - r * VENN_H) / 2;
  const centres = [
    [cx - s / 2, top + r],
    [cx + s / 2, top + r],
    [cx, top + r + s * 0.866],
  ] as const;
  // Where the three meet: the centres' middle.
  const gy = top + r + s * 0.289;
  const els: Element[] = centres.map(([px, py]) =>
    tinted(k, 'circle', px - r, py - r, r * 2, r * 2, { opacity: 0.8, strokeWidth: 'medium' }),
  );
  const spots = centres.map(([px, py]) => {
    const dx = px - cx;
    const dy = py - gy;
    const len = Math.hypot(dx, dy) || 1;
    return [px + (dx / len) * r * LABEL_REACH, py + (dy / len) * r * LABEL_REACH] as const;
  });
  const lw = r * 0.98;
  const units = largest(4.8, 2.6, (a) =>
    SWEET.circles.every(
      ([name, line], i) =>
        centredPair(k, spots[i]![0], spots[i]![1], lw, name, line, a).height <= r * 0.72,
    ),
  );
  SWEET.circles.forEach(([name, line], i) =>
    els.push(...centredPair(k, spots[i]![0], spots[i]![1], lw, name, line, units).els),
  );
  const pill = accentPill(k, 0, 0, SWEET.spot, Math.min(3.2, r / k.u / 9));
  els.push({
    ...pill,
    x: Math.round(k.box.x + cx - pill.width / 2),
    y: Math.round(k.box.y + gy - pill.height / 2),
  });
  return els;
}

/** The figure in bold and what it counts, quieter, beside it (or under it in a narrow column), from (x, y). Returns
 *  them and how tall they are. */
function sweetFigure(k: Kit, x: number, y: number, w: number, units: number, stacked: boolean) {
  const { u } = k;
  const [fig, what] = SWEET.figure;
  const f = figure(k, x, y, stacked ? w : w * 0.32, fig, units);
  if (stacked) {
    const l = muted(block(k, x, below(k, f) + u, w, what, type(k, 3.1)));
    return { els: [f, l] as Element[], height: below(k, l) - y };
  }
  const lx = x + w * 0.32 + u * 4;
  const l = muted(block(k, lx, 0, x + w - lx, what, type(k, 3.3)));
  const h = Math.max(f.height, l.height);
  return { els: [f, placed(k, l, y + (h - l.height) / 2)] as Element[], height: h };
}

/** Sweet Spot: a header line, the title and a lead, the three circles as large as the page allows with the sweet spot
 *  in an accent pill, and over a hairline at the foot a figure and what it counts. A square drops the lead and the
 *  figure; a landscape page sets the title, lead and figure down the left. */
export function sweetSpotPage(k: Kit): Element[] {
  const { width: W, height: H } = k.box;
  const { u } = k;
  const shape = shapeOf(k);
  const els: Element[] = [...header(k, ...SWEET.header)];
  if (shape === 'square') {
    const head = designTitle(k, W, SWEET.title);
    const vy = head.bottom + u * 3;
    return [...els, ...head.els, ...venn(k, 0, vy, W, H - vy)];
  }
  if (shape === 'wide') {
    const cw = W * 0.32;
    const head = designIntro(k, cw, SWEET.title, SWEET.lead);
    const foot = sweetFigure(k, 0, 0, cw, 12, true);
    const fy = H - foot.height;
    const vx = cw + u * 6;
    return [
      ...els,
      ...head.els,
      hairline(k, 0, fy - u * 4, cw),
      ...sweetFigure(k, 0, fy, cw, 12, true).els,
      ...venn(k, vx, u * 10, W - vx, H - u * 10),
    ];
  }
  const head = designIntro(k, W, SWEET.title, SWEET.lead);
  const foot = sweetFigure(k, 0, 0, W, 12, false);
  const fy = H - foot.height;
  const vy = head.bottom + u * 4;
  return [
    ...els,
    ...head.els,
    ...venn(k, 0, vy, W, fy - u * 8 - vy),
    hairline(k, 0, fy - u * 4, W),
    ...sweetFigure(k, 0, fy, W, 12, false).els,
  ];
}
