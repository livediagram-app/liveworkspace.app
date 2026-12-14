// The Design infographic layouts built for Work Tracker 1747 (docs/specs/007-editor/pages-mode.md "Design
// infographics"): the pages that show how ideas relate, each a framework drawn as one big picture whose look is the
// point (a priority matrix, three qualities meeting, a scale between two poles, an organisation, a hub and its spokes, a
// strategy's pillars, a pyramid of levels), led by the one part the diagram is about. Pure builders on the page kit, the
// tall-page parts (page-layout-tall-kit.ts), the Content set's stacking parts and the shared shape parts of
// slide-layout-kit.ts, laid out in units of the page's short side, so a tall page, a square and a landscape page each
// get their own arrangement; never shared with a slide builder. The accent (the Bold preset) is on the one part only;
// words over it are near white. This file holds the set's shared parts, Priority Matrix and Sweet Spot; -design-3.ts
// and -design-4.ts the rest, -design.ts the catalogue.
import {
  BOLD_EM,
  labelCssFont,
  labelFontPx,
  labelWeight,
  PADDING_PX,
  readTextSize,
  renderElementsToSvg,
  TEXT_MEASURE_RESERVE_PX,
  textAdvanceEm,
  textLinesAt,
  textWordsWidth,
  type Element,
  type ShapeElement,
  type TextElement,
} from '@livedocuments/document';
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
import { below, block, stackedFacts } from './page-layouts-set-content';
import { accentPill, figure, largest } from './page-layouts-set-highlights';
import { wordsFit } from './page-layouts-set-time-2';

/** Whether each word of a text fits its box with a tenth to spare: the canvas keeps a little room inside a box, so a
 *  word measured right at its width may still break between its letters. */
export const wordsFitSafely = (el: TextElement) => wordsFit({ ...el, width: el.width * 0.9 });

/** The title set large and the quiet lead under a page's header line, from (x, 11 units down), `w` wide. A square sets
 *  its title a step smaller; a page clearly taller than A4's content a step larger. */
export function designIntro(
  k: Kit,
  w: number,
  title: string,
  lead: string,
  x = 0,
  wideUnits = 5.2,
) {
  const { u } = k;
  const shape = shapeOf(k);
  const roomy = k.box.height / u >= 140;
  const units = shape === 'tall' ? (roomy ? 7.6 : 7) : shape === 'square' ? 6.2 : wideUnits;
  // A step smaller (to 85%) where that holds the title to two lines, then balanced at that size.
  const lines = (a: number) => {
    const el = k.text(x, 0, w, 1, title, bold(k, a));
    return textLinesAt(el, el.textScale ?? 1, k.face);
  };
  let at = units;
  while (lines(at) > 2 && at > units * 0.85) at *= 0.97;
  const { props, bw } = balancedTitle(k, w, title, at, units * 0.75, { textAlignY: 'bottom' });
  const t = block(k, x, u * 11, bw, title, props);
  const l = muted(
    balancedBlock(k, x, below(k, t) + u * 2, w * 0.88, lead, type(k, shape === 'tall' ? 3.5 : 3.2)),
  );
  return { els: [t, l] as Element[], bottom: below(k, l) };
}

/** The title alone, as a square sets it (it drops the lead so the diagram keeps its size). */
export function designTitle(k: Kit, w: number, title: string) {
  const { props, bw } = balancedTitle(k, w, title, 6.2, 6.2 * 0.75);
  const t = block(k, 0, k.u * 11, bw, title, props);
  return { els: [t] as Element[], bottom: below(k, t) };
}

/** A title's type and balanced width: at `units`, or a step smaller (down to `least`) where only that keeps its last
 *  line from holding a word alone across the whole range (the export's `WRAP_SLACK`, the canvas's `CANVAS_SLACK`);
 *  failing that, the first size whose last line keeps two as drawn; failing that, the one stranding a word in the fewest
 *  wraps (`strandedScore`). */
function balancedTitle(
  k: Kit,
  w: number,
  title: string,
  units: number,
  least: number,
  extra: Partial<TextElement> = {},
) {
  const at = (a: number) => {
    const props = { ...bold(k, a), ...extra };
    const bw = balancedWidth(k, w, title, props);
    const el = k.text(0, 0, bw, 1, title, props);
    const steady =
      WRAP_SLACK.every((f) => !lone(drawnLines({ ...el, width: bw * f }))) &&
      CANVAS_SLACK.every((f) => !lone(faceLines(k, el, bw * f)));
    return { props, bw, steady, alone: endsAlone(el, bw, k), score: strandedScore(k, el, bw) };
  };
  const sizes = [units];
  for (let a = units * 0.97; a >= least; a *= 0.97) sizes.push(a);
  const tried = sizes.map(at);
  // Failing both, the size that strands a word in the fewest wraps, the largest of equals, never `units` by default.
  const fewest = tried.reduce((a, b) => (b.score < a.score ? b : a));
  return tried.find((t) => t.steady) ?? tried.find((t) => !t.alone) ?? fewest;
}

// A browser fits a little more on a line than an export does, and a font may run a touch wider: a width is checked
// from 95% to 115% of itself.
export const WRAP_SLACK = [1.15, 1.1, 1.05, 1, 0.95];
// The width as drawn and a little either side: what a text holds to where no width clears the whole range.
const NEAR_SLACK = [1.05, 1, 0.95];
// The canvas's wrap, from the width as measured to a tenth wider: the browser sets Inter's display sizes tighter than
// its advances or the 2D measure say (Hub and Spokes' "Drop-offs in the" fits a 169px A4 spoke line in the editor, where
// the advances make it 184px, 9% over), so a line the measure breaks may hold one more word there.
export const CANVAS_SLACK = [1, 1.05, 1.1];

// The export's lines for a text, kept by everything that sets them but where the box sits: a layout tries the same text
// at the same widths many times over (each width across the slack range, each size it fits), and a render is costly.
const DRAWN = new Map<string, string[]>();
const DRAWN_MAX = 20_000;

// A text's wrap hangs on what it says, its type and its width, not on where it sits or what it is called: the key the
// measurements below are kept under.
const wrapKey = (el: TextElement) => {
  const { id: _id, x: _x, y: _y, ...look } = el;
  return JSON.stringify(look);
};

// Per kit (one layout build, with its canvas measure): the canvas's lines and each text's balanced width, once.
const faced = new WeakMap<Kit, Map<string, string[]>>();
const balanced = new WeakMap<Kit, Map<string, number>>();
const keptFor = <V>(store: WeakMap<Kit, Map<string, V>>, k: Kit) => {
  let m = store.get(k);
  if (!m) store.set(k, (m = new Map<string, V>()));
  return m;
};

/** The lines a text breaks into where it is drawn: the export's own word wrap, read off its rendering. */
export function drawnLines(el: TextElement): string[] {
  const key = wrapKey(el);
  const known = DRAWN.get(key);
  if (known) return known;
  const svg = renderElementsToSvg({ id: 'measure', name: 'measure', elements: [el] }, {});
  const lines = [...svg.matchAll(/<tspan[^>]*>([^<]*)<\/tspan>/g)].map((m) => m[1]!);
  if (DRAWN.size >= DRAWN_MAX) DRAWN.clear();
  DRAWN.set(key, lines);
  return lines;
}

/** The lines the editor's canvas sets a text in, `lw` wide: its words wrapped greedily in the box less its padding and a
 *  pixel's reserve, as the canvas does, measured with the canvas's own measure (`k.face`) where the layout is placed in
 *  the editor, else with Inter's advances, the face the canvas sets them in. */
export function faceLines(k: Kit, el: TextElement, lw: number): string[] {
  const kept = keptFor(faced, k);
  const key = `${lw}|${wrapKey(el)}`;
  const known = kept.get(key);
  if (known) return known;
  const lines = measureFaceLines(k, el, lw);
  kept.set(key, lines);
  return lines;
}

function measureFaceLines(k: Kit, el: TextElement, lw: number): string[] {
  const face = k.face;
  const px = labelFontPx(readTextSize(el.textSize)) * (el.textScale ?? 1);
  const weight = labelWeight(el);
  const font = labelCssFont({ weight, italic: el.textItalic, px, family: face?.family(el) });
  const measure =
    face && face.ready?.(font) !== false
      ? (s: string) => face.measure(s, font)
      : (s: string) => textAdvanceEm(s) * px * (weight >= 600 ? BOLD_EM : 1);
  const room = Math.max(1, lw - 2 * PADDING_PX[el.padding ?? 'none'] - TEXT_MEASURE_RESERVE_PX);
  const lines: string[] = [];
  let line = '';
  for (const word of (el.label ?? '').split(/\s+/).filter(Boolean)) {
    if (line && measure(`${line} ${word}`) > room) {
      lines.push(line);
      line = word;
    } else line = line ? `${line} ${word}` : word;
  }
  return [...lines, line];
}

const lone = (lines: readonly string[]) =>
  lines.length > 1 && !lines[lines.length - 1]!.trim().includes(' ');

/** Whether a text, drawn `lw` wide, ends on a word alone on a line of its own: in the export's wrap, or, given the
 *  kit, in the canvas's (`faceLines`) anywhere across the browser's tighter setting (`CANVAS_SLACK`). */
export function endsAlone(el: TextElement, lw: number, k?: Kit) {
  if (lone(drawnLines({ ...el, width: lw }))) return true;
  return k !== undefined && CANVAS_SLACK.some((f) => lone(faceLines(k, el, lw * f)));
}

/** The width, up to `w`, at which a text of `props` never ends on a word alone on its last line: narrowed a step at a
 *  time until its last line keeps two words across the range a browser and an export wrap within (`WRAP_SLACK`), in the
 *  export's wrap and the canvas's (`faceLines`), every word still whole, never below 60% of `w` nor into more than one
 *  more line (failing the whole range, the width as drawn and a little either side, then as drawn); failing all of
 *  those, the width tried that strands a word in the fewest wraps (`strandedScore`), `w` only where no width keeps
 *  every word whole in no more lines. */
export function balancedWidth(
  k: Kit,
  w: number,
  label: string,
  props: Partial<TextElement>,
  // Never into more lines than at `w`, for a text the page is laid out around (a lead, a caption); else at most one more.
  keepLines = false,
) {
  if (label.split(/\s+/).length < 3) return w;
  const kept = keptFor(balanced, k);
  const key = `${w}|${keepLines}|${label}|${JSON.stringify(props)}`;
  const known = kept.get(key);
  if (known !== undefined) return known;
  const at = searchBalancedWidth(k, w, label, props, keepLines);
  kept.set(key, at);
  return at;
}

function searchBalancedWidth(
  k: Kit,
  w: number,
  label: string,
  props: Partial<TextElement>,
  keepLines: boolean,
) {
  const lines = (lw: number) => {
    const el = k.text(0, 0, lw, 1, label, props);
    return Math.max(drawnLines(el).length, faceLines(k, el, lw).length);
  };
  const most = lines(w) + (keepLines ? 0 : 1);
  const fine = (lw: number, drawn: readonly number[], shown: readonly number[]) => {
    const el = k.text(0, 0, lw, 1, label, props);
    return (
      drawn.every((f) => !lone(drawnLines({ ...el, width: lw * f }))) &&
      shown.every((f) => !lone(faceLines(k, el, lw * f))) &&
      wordsFitSafely(el) &&
      lines(lw) <= most
    );
  };
  // The whole range in both wraps first; then the export's whole range; then the export as drawn and a little either
  // side; then as drawn. The canvas's wrap holds to CANVAS_SLACK throughout: the browser sets a display size tighter
  // than any measure says.
  const widths: number[] = [];
  for (let at = w; at >= w * 0.6; at *= 0.95) widths.push(at);
  for (const [drawn, shown] of [
    [WRAP_SLACK, WRAP_SLACK],
    [WRAP_SLACK, CANVAS_SLACK],
    [NEAR_SLACK, CANVAS_SLACK],
    [[1], CANVAS_SLACK],
  ])
    for (const at of widths) if (fine(at, drawn!, shown!)) return at;
  // No width clears even that: the one tried that strands a word in the fewest wraps (as drawn counting most), every
  // word whole and in no more lines, the widest of equals; never `w` merely for being first, which may be the worst.
  return (
    bestWidth(widths, (lw) => {
      const el = k.text(0, 0, lw, 1, label, props);
      return wordsFitSafely(el) && lines(lw) <= most ? strandedScore(k, el, lw) : undefined;
    }) ?? w
  );
}

// How badly a text `lw` wide strands a word on its last line: each wrap that leaves one (the export's across
// WRAP_SLACK, the canvas's across CANVAS_SLACK) counts one, the export's and the canvas's as drawn ten each, as those
// are the lines most often seen. 0 is a text that never strands one.
export function strandedScore(k: Kit, el: TextElement, lw: number) {
  let score = 0;
  for (const f of WRAP_SLACK)
    if (lone(drawnLines({ ...el, width: lw * f }))) score += f === 1 ? 10 : 1;
  for (const f of CANVAS_SLACK) if (lone(faceLines(k, el, lw * f))) score += f === 1 ? 10 : 1;
  return score;
}

/** Of `widths` (widest first), the one `score` rates lowest, the first of equals; undefined where `score` rules every one
 *  out. */
export function bestWidth(widths: readonly number[], score: (lw: number) => number | undefined) {
  let best: { at: number; score: number } | undefined;
  for (const at of widths) {
    const s = score(at);
    if (s !== undefined && (!best || s < best.score)) best = { at, score: s };
  }
  return best?.at;
}

/** A text block (`block`) narrowed to its balanced width, so its last line never holds a word alone, in no more lines
 *  than at `w`, so what is laid out around it keeps its place. */
export function balancedBlock(
  k: Kit,
  x: number,
  y: number,
  w: number,
  label: string,
  props: Partial<TextElement>,
) {
  return block(k, x, y, balancedWidth(k, w, label, props, true), label, props);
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
  title: 'Where to start: two quick wins',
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
    const cw = W * 0.33;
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
  title: 'Find the work you were made for',
  lead: 'Where what you enjoy, what you are good at and what people will pay for all meet.',
  // Top left, top right, bottom: each quality and a line on it.
  circles: [
    ['What you love doing', 'Time flies when you do it'],
    ['What you are good at', 'Friends ask you for help with it'],
    ['What people pay for', 'Open jobs near you now'],
  ] as const,
  spot: 'YOUR NEXT JOB',
  figure: [
    '3 in 4',
    'people we advised last year found work in their sweet spot within six months',
  ] as const,
};

// How far apart the circles' centres sit, as a share of their radius, and the drawn set's size in radii.
const VENN_SPACING = 1.2;
const VENN_W = 2 + VENN_SPACING;
const VENN_H = 2 + VENN_SPACING * 0.866;
// How far from its circle's centre each quality is set, away from the other two, as a share of the radius.
// How far out from the meeting point each quality's words may sit, and how wide, as shares of a circle's radius: the
// layout takes the pair that sets the words largest while every corner of their box stays inside its own circle and
// clear of the other two.
const LABEL_REACHES = [0.42, 0.48, 0.54, 0.6, 0.66];
const LABEL_WIDTHS = [0.56, 0.64, 0.72, 0.8, 0.9];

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
  // Neither the name nor the quiet line ends on a word alone: each box narrows, still centred, until its last line
  // keeps two.
  const nameProps = { ...bold(k, units), ...centre };
  const nw = balancedWidth(k, w, name, nameProps);
  const n = block(k, cx - nw / 2, 0, nw, name, nameProps);
  const lineProps = { ...type(k, units * 0.78), ...centre };
  const lw = balancedWidth(k, w, line, lineProps);
  const l = block(k, cx - lw / 2, 0, lw, line, lineProps);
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
  const spotsAt = (reach: number) =>
    centres.map(([px, py]) => {
      const dx = px - cx;
      const dy = py - gy;
      const len = Math.hypot(dx, dy);
      return [px + (dx / len) * r * reach, py + (dy / len) * r * reach] as const;
    });
  const margin = k.u * 1.5;
  // Whether a centred text's ink (its box's height, as wide as its words run, a little over) sits in the part of circle
  // `i` the other two leave, every corner a margin clear of every outline.
  const inRegion = (i: number, el: TextElement) => {
    const ink = Math.min(el.width, textWordsWidth(el) * 1.08);
    const mid = el.x - k.box.x + el.width / 2;
    const top = el.y - k.box.y;
    return [-1, 1].every((ex) =>
      [top, top + el.height].every((py) => {
        const px = mid + (ex * ink) / 2;
        return centres.every(([ox, oy], j) => {
          const d = Math.hypot(px - ox, py - oy);
          return j === i ? d <= r - margin : d >= r + margin;
        });
      }),
    );
  };
  // A size and width at which every quality and line sits in its region, and, where one is found, none ends on a word
  // alone (in the export's wrap or the canvas's): across the whole wrap range first, then nearer as drawn, then as
  // drawn, else the largest that fits.
  // Each try's pairs, placed once: where they sit hangs on the reach, width and size, not on the wrap range asked.
  const placedAt = new Map<string, TextElement[][] | null>();
  const pairsAt = (reach: number, share: number, a: number) => {
    const key = `${reach}|${share}|${a}`;
    if (placedAt.has(key)) return placedAt.get(key)!;
    const spots = spotsAt(reach);
    const pairs: TextElement[][] = [];
    const sits = SWEET.circles.every(([name, line], i) => {
      const [sx, sy] = spots[i]!;
      const [named, said] = centredPair(k, sx, sy, r * share, name, line, a).els as TextElement[];
      pairs.push([named!, said!]);
      return inRegion(i, named!) && inRegion(i, said!) && wordsFitSafely(named!);
    });
    placedAt.set(key, sits ? pairs : null);
    return sits ? pairs : null;
  };
  const fits = (reach: number, share: number, a: number, slack: readonly number[]) => {
    const pairs = pairsAt(reach, share, a);
    return (
      pairs !== null &&
      pairs.every((pair) => pair.every((t) => slack.every((f) => !endsAlone(t, t.width * f, k))))
    );
  };
  let best = { reach: LABEL_REACHES[0]!, share: LABEL_WIDTHS[0]!, units: 0 };
  for (const slack of [WRAP_SLACK, NEAR_SLACK, [1], []]) {
    for (const reach of LABEL_REACHES) {
      for (const share of LABEL_WIDTHS) {
        const a = largest(4.8, 2.2, (n) => fits(reach, share, n, slack));
        if (fits(reach, share, a, slack) && a > best.units) best = { reach, share, units: a };
      }
    }
    if (best.units > 0) break;
  }
  const spots = spotsAt(best.reach);
  SWEET.circles.forEach(([name, line], i) =>
    els.push(
      ...centredPair(k, spots[i]![0], spots[i]![1], r * best.share, name, line, best.units).els,
    ),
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
    const l = muted(balancedBlock(k, x, below(k, f) + u, w, what, type(k, 3.1)));
    return { els: [f, l] as Element[], height: below(k, l) - y };
  }
  const lx = x + w * 0.32 + u * 4;
  const l = muted(balancedBlock(k, lx, 0, x + w - lx, what, type(k, 3.3)));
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
