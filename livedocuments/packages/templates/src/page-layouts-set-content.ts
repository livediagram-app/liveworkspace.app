// The Content infographic layouts built for Work Tracker 1741 (docs/specs/007-editor/pages-mode.md "Layouts", Content):
// the everyday explaining page, each built for one job (tips people act on, the questions people ask, myths set right,
// words defined, values made concrete, the ideas worth keeping from a talk, an explainer in columns) and led by one
// thing. Pure builders on the page kit and the tall-page parts (page-layout-tall-kit.ts), laid out in units of the
// page's short side, so a tall page (A4, Letter, a 4:5 post, a story), a square and a landscape page each get their own
// arrangement. Every text's box is sized to its words (`block`), so the parts stack without gaps or overlaps on every
// page and a row shares out only the room that is left. Colours are the theme's: the quieter ink is the theme's own at
// MUTED_INK, the accent a shape bound to the Bold preset, panels the Soft one and hairlines a neutral sliver. This file
// holds the shared parts, Top Tips, Questions and Answers and Myths and Facts; -content-2.ts and -content-3.ts the rest.
import {
  LABEL_FONT_PX,
  textLinesAt,
  type Element,
  type TextElement,
} from '@livedocuments/document';
import type { Kit } from './page-layout-kit';
import {
  accentNumber,
  accentTick,
  hairline,
  labelledFact,
  muted,
  tagPill,
} from './slide-layout-kit';
import { bold, facts, header, kicker, shapeOf, type } from './page-layout-tall-kit';

// A text's line height as a share of its size (the canvas's), and the room kept under its last line.
const LINE = 1.25;
const BLOCK_PAD = 2;

/** A text at (x, y), `w` wide, its box as tall as its words wrap to (at least `minLines`), so the next part can sit
 *  straight under it. `props` is its type (type, bold or display). The lines are the canvas's own where the kit has its
 *  measure (Kit.face), so no spare line sits under the words; else the cautious estimate. */
export function block(
  k: Kit,
  x: number,
  y: number,
  w: number,
  label: string,
  props: Partial<TextElement>,
  minLines = 1,
): TextElement {
  const el = k.text(x, y, w, 1, label, props);
  const scale = el.textScale ?? 1;
  const lines = Math.max(minLines, textLinesAt(el, scale, k.face));
  return { ...el, height: Math.ceil(lines * LABEL_FONT_PX.lg * scale * LINE) + BLOCK_PAD };
}

/** Where a block ends, in the box's terms. */
export const below = (k: Kit, el: TextElement) => el.y + el.height - k.box.y;

/** Rows laid `rowH` apart from `y`, built at the largest type up to `units` at which every row's words end inside its
 *  row (down to 70% of it): `build` lays them at a type and returns each row's elements. */
export function fitRows(
  k: Kit,
  y: number,
  rowH: number,
  units: number,
  build: (units: number) => Element[][],
): Element[] {
  const floor = units * 0.7;
  for (let at = units; ; at = Math.max(floor, at * 0.94)) {
    const rows = build(at);
    const fits = rows.every((els, i) =>
      els.every((el) => el.type !== 'text' || below(k, el) <= y + (i + 1) * rowH - k.u * 0.6 + 1),
    );
    if (fits || at <= floor) return rows.flat();
  }
}

/** A text set at the foot of a column: its box as tall as its words, ending at the page's foot. */
export function footBlock(
  k: Kit,
  x: number,
  w: number,
  label: string,
  props: Partial<TextElement>,
): TextElement {
  const el = block(k, x, 0, w, label, props);
  return { ...el, y: Math.round(k.box.y + k.box.height - el.height) };
}

/** A soft panel: a plain rounded box the layout pass binds to the theme's Soft preset (a pale tint of the accent). */
export function panel(k: Kit, x: number, y: number, w: number, h: number): Element {
  return k.shape('square', x, y, w, h, { label: '', borderRadius: 'md' });
}

/** The title set large and the lead under it in the quieter ink, each box as tall as its words, so a title or lead on
 *  one line (a square, a landscape column) leaves no empty line under it. Returns them and where they end. */
export function intro(
  k: Kit,
  x: number,
  y: number,
  w: number,
  title: string,
  titleUnits: number,
  lead: string,
  leadUnits: number,
  leadW = w * 0.88,
  // The fewest lines the title's and the lead's boxes hold, so longer words written in keep their type.
  roomLines = 1,
  leadLines = roomLines,
): { els: Element[]; bottom: number } {
  // A step smaller (to 85%) where that holds the title to two lines, so a three-line box never leaves a gap.
  const lines = (units: number) => {
    const el = k.text(x, y, w, 1, title, bold(k, units));
    return textLinesAt(el, el.textScale ?? 1, k.face);
  };
  let at = titleUnits;
  while (lines(at) > 2 && at > titleUnits * 0.85) at *= 0.97;
  // Set to the foot of its box: where the canvas sets on one line a title the box holds two for (as an export may wrap
  // it), the spare line falls above it, under the header, not between the title and its lead.
  const t = block(k, x, y, w, title, { ...bold(k, at), textAlignY: 'bottom' }, roomLines);
  const l = muted(block(k, x, below(k, t) + k.u * 2, leadW, lead, type(k, leadUnits), leadLines));
  return { els: [t, l], bottom: below(k, l) };
}

/** Three labelled facts stacked down a column, from `y`: a landscape page's left column foot. */
export function stackedFacts(
  k: Kit,
  x: number,
  y: number,
  w: number,
  rows: readonly (readonly [string, string])[],
  bottom = Infinity,
): Element[] {
  // Closer together where the column is short (a Letter or 4:3 page turned landscape), each fact still whole.
  const first = labelledFact(k, x, y, w, ...rows[0]!);
  const boxes = first.flatMap((el) => ('height' in el ? [el] : []));
  const factH =
    Math.max(...boxes.map((el) => el.y + el.height)) - Math.min(...boxes.map((el) => el.y));
  const pitch = Math.min(k.u * 12.5, (bottom - y - factH) / Math.max(1, rows.length - 1));
  return rows.flatMap(([label, value], i) => labelledFact(k, x, y + i * pitch, w, label, value));
}

// ---------- Top Tips: practical advice, the one tip that matters most leading.

export const TIPS = {
  header: ['Riverside Cycle Club · Winter guide', 'Six tips'] as const,
  title: 'Six tips for riding through winter',
  lead: 'From members who ride every week of the year, whatever the weather.',
  first: {
    kicker: 'If you do one thing',
    tip: 'Lights on from 3pm',
    line: 'Front and back: drivers see a moving light long before a bright jacket.',
  },
  tips: [
    ['Drop your tyres by 10 psi', 'More rubber on the road grips wet leaves and cold tarmac.'],
    ['Dress to be cold for ten minutes', 'Warm at the door means far too hot by the bridge.'],
    ['Brake earlier, and gently', 'Wet rims need twice the distance to stop.'],
    ['Ride where drivers expect you', 'A metre out from the kerb keeps you clear of drains.'],
    ['Wipe the chain every week', 'Road salt eats a chain in a month if it is left on.'],
  ] as const,
  facts: [
    ['Ride with us', 'Sundays, 9am'],
    ['Meet at', 'The Boathouse'],
    ['Lights to lend', 'At the desk'],
  ] as const,
};

/** The tip that matters most on a soft panel: its number in an accent disc, a kicker, the tip in bold and why. */
function heroTip(k: Kit, x: number, y: number, w: number, units: number) {
  const { u } = k;
  const pad = u * 3.5;
  const d = u * units * 2.4;
  const tx = x + pad + d + u * 4;
  const tw = x + w - pad - tx;
  const kick = kicker(k, tx, y + pad, tw, TIPS.first.kicker);
  const tip = block(k, tx, y + pad + u * 5.5, tw, TIPS.first.tip, bold(k, units));
  const line = muted(block(k, tx, below(k, tip) + u, tw, TIPS.first.line, type(k, units * 0.68)));
  const h = below(k, line) - y + pad;
  return {
    els: [panel(k, x, y, w, h), accentNumber(k, x + pad, y + pad, d, '1'), kick, tip, line],
    h,
  };
}

/** The other tips down a column, a hairline over each: its number in bold in the quieter ink, the tip in bold and a
 *  quiet line of why. */
function tipRows(
  k: Kit,
  x: number,
  y: number,
  w: number,
  rowH: number,
  units: number,
  withWhy = true,
): Element[] {
  const { u } = k;
  const numW = u * units * 2.4;
  const tx = x + numW;
  const tw = w - numW;
  return fitRows(k, y, rowH, units, (at) =>
    TIPS.tips.map(([tip, line], i) => {
      const ry = y + i * rowH;
      const pad = Math.min(u * 2.5, rowH * 0.15);
      const t = block(k, tx, ry + pad, tw, tip, bold(k, at));
      return [
        hairline(k, x, ry, w),
        muted(k.text(x, ry + pad, numW, t.height, String(i + 2), bold(k, at))),
        t,
        ...(withWhy
          ? [muted(block(k, tx, below(k, t) + u * 0.5, tw, line, type(k, at * 0.78)))]
          : []),
      ];
    }),
  );
}

/** Top Tips: a header line, the title and a lead, the one tip that matters most on a panel, five more under hairlines
 *  and where to ride with the club at the foot. */
export function topTips(k: Kit): Element[] {
  const { width: W, height: H } = k.box;
  const { u } = k;
  const shape = shapeOf(k);
  const top = header(k, ...TIPS.header);
  const n = TIPS.tips.length;
  if (shape === 'wide') {
    // The title, lead and facts down the left; the tips down the right.
    const colW = W * 0.36;
    const rx = W * 0.42;
    const head = intro(k, 0, u * 12, colW, TIPS.title, 7, TIPS.lead, 3.1);
    const hero = heroTip(k, rx, u * 12, W - rx, 3.4);
    const rowsTop = u * 16 + hero.h;
    return [
      ...top,
      ...head.els,
      // Close under the lead, so no empty band opens down the column.
      ...stackedFacts(k, 0, head.bottom + u * 8, colW, TIPS.facts, H),
      ...hero.els,
      ...tipRows(k, rx, rowsTop, W - rx, (H - rowsTop) / n, 2.9),
    ];
  }
  if (shape === 'square') {
    // The facts and each tip's why give way, so the tips keep their type.
    const head = intro(k, 0, u * 11, W, TIPS.title, 6, TIPS.lead, 2.8);
    const hero = heroTip(k, 0, head.bottom + u * 3, W, 3.4);
    const rowsTop = head.bottom + u * 6 + hero.h;
    return [
      ...top,
      ...head.els,
      ...hero.els,
      ...tipRows(k, 0, rowsTop, W, (H - rowsTop) / n, 3.2, false),
    ];
  }
  const roomy = H / u >= 140;
  const head = intro(k, 0, u * 10, W, TIPS.title, roomy ? 8 : 7.2, TIPS.lead, 3.2);
  const hero = heroTip(k, 0, head.bottom + u * 3, W, roomy ? 3.8 : 3.5);
  const rowsTop = head.bottom + u * 6 + hero.h;
  const rowH = Math.min(u * 16, (H - u * 16 - rowsTop) / n);
  return [
    ...top,
    ...head.els,
    ...hero.els,
    ...tipRows(k, 0, rowsTop, W, rowH, roomy ? 3.3 : 3.1),
    ...facts(k, 0, H - u * 10, W, TIPS.facts),
  ];
}

// ---------- Questions and Answers: what people ask, the most asked first.

export const FAQ = {
  header: ['Hartley Council · Bins and recycling', 'From Monday 3 March'] as const,
  title: 'Your new bin collections, answered',
  lead: 'The five questions residents have asked us most since the change.',
  top: {
    tag: 'Most asked',
    q: 'Which bin goes out which week?',
    a: 'Blue one week, green the next, on your usual day. Food waste still goes out every week.',
  },
  questions: [
    ['What if my bin is missed?', 'Report it online by 5pm the next working day and we come back.'],
    ['Can I get a bigger bin?', 'Yes, free, if five or more people live in your home.'],
    ['Where do batteries go now?', 'In a clear bag on top of your blue bin, never inside it.'],
    ['Is garden waste still collected?', 'Every other Friday, for £45 a year from April.'],
  ] as const,
  facts: [
    ['Still stuck?', '0300 123 4567'],
    ['Online', 'hartley.gov.uk'],
    ['Lines open', '8am to 6pm'],
  ] as const,
};

/** The most asked question on a soft panel: a Most Asked pill in the accent, the question in bold and its answer. */
function topQuestion(k: Kit, x: number, y: number, w: number, units: number) {
  const { u } = k;
  const pad = u * 3.5;
  const tw = w - pad * 2;
  const pill = tagPill(k, 'accent', x + pad, y + pad, u * 24, u * 5, FAQ.top.tag);
  const q = block(k, x + pad, y + pad + u * 7, tw, FAQ.top.q, bold(k, units));
  const a = block(k, x + pad, below(k, q) + u, tw, FAQ.top.a, type(k, units * 0.72));
  const h = below(k, a) - y + pad;
  return { els: [panel(k, x, y, w, h), pill, q, a], h };
}

/** A question in bold over its answer in the quieter ink, from `y`. */
function qa(k: Kit, x: number, y: number, w: number, q: string, a: string, units: number) {
  const qt = block(k, x, y, w, q, bold(k, units));
  return [qt, muted(block(k, x, below(k, qt) + k.u * 0.5, w, a, type(k, units * 0.84)))];
}

/** The other questions down a column, a hairline over each. */
function questionRows(k: Kit, x: number, y: number, w: number, rowH: number, units: number) {
  const pad = Math.min(k.u * 2.5, rowH * 0.15);
  return fitRows(k, y, rowH, units, (at) =>
    FAQ.questions.map(([q, a], i) => [
      hairline(k, x, y + i * rowH, w),
      ...qa(k, x, y + i * rowH + pad, w, q, a, at),
    ]),
  );
}

/** Questions and Answers: a header line, the title and a lead, the most asked question on a panel, four more under
 *  hairlines and where to ask at the foot. */
export function questionsPage(k: Kit): Element[] {
  const { width: W, height: H } = k.box;
  const { u } = k;
  const shape = shapeOf(k);
  const top = header(k, ...FAQ.header);
  const n = FAQ.questions.length;
  if (shape === 'wide') {
    const colW = W * 0.36;
    const rx = W * 0.42;
    const head = intro(k, 0, u * 12, colW, FAQ.title, 7, FAQ.lead, 3.1);
    const first = topQuestion(k, rx, u * 12, W - rx, 3.4);
    const rowsTop = u * 16 + first.h;
    return [
      ...top,
      ...head.els,
      ...stackedFacts(k, 0, head.bottom + u * 8, colW, FAQ.facts, H),
      ...first.els,
      ...questionRows(k, rx, rowsTop, W - rx, (H - rowsTop) / n, 2.9),
    ];
  }
  if (shape === 'square') {
    // The four questions two by two under the panel; the facts give way.
    const head = intro(k, 0, u * 11, W, FAQ.title, 6, FAQ.lead, 2.8);
    const first = topQuestion(k, 0, head.bottom + u * 3, W, 3.4);
    const gridTop = head.bottom + u * 7 + first.h;
    const gap = u * 5;
    const cw = (W - gap) / 2;
    const cellH = (H - gridTop) / 2;
    // Two rows of two: fitRows reads each pair as one row.
    return [
      ...top,
      ...head.els,
      ...first.els,
      ...fitRows(k, gridTop, cellH, 2.8, (at) =>
        [0, 1].map((r) => {
          // A row's questions share the taller one's box, each set to its foot, so both questions and both answers
          // start level whichever wraps.
          const cy = gridTop + r * cellH;
          const cells = FAQ.questions
            .slice(r * 2, r * 2 + 2)
            .map(([q, a], c) => qa(k, c * (cw + gap), cy + u * 2.5, cw, q, a, at));
          const ay = Math.max(...cells.map(([, ans]) => ans!.y));
          const qh = Math.max(...cells.map(([qt]) => qt!.height));
          return cells.flatMap(([qt, ans], c) => [
            hairline(k, c * (cw + gap), cy, cw),
            { ...qt!, height: qh, textAlignY: 'bottom' },
            { ...ans!, y: ay },
          ]);
        }),
      ),
    ];
  }
  const roomy = H / u >= 140;
  const head = intro(k, 0, u * 10, W, FAQ.title, roomy ? 8 : 7.2, FAQ.lead, 3.2);
  const first = topQuestion(k, 0, head.bottom + u * 3, W, roomy ? 3.8 : 3.5);
  const rowsTop = head.bottom + u * 6 + first.h;
  const rowH = Math.min(u * 18, (H - u * 16 - rowsTop) / n);
  return [
    ...top,
    ...head.els,
    ...first.els,
    ...questionRows(k, 0, rowsTop, W, rowH, roomy ? 3.3 : 3.1),
    ...facts(k, 0, H - u * 10, W, FAQ.facts),
  ];
}

// ---------- Myths and Facts: what people wrongly believe, each set right.

export const MYTHS = {
  header: ['Northgate Health · Sleep clinic', 'Patient leaflet'] as const,
  title: 'Five sleep myths, and what is true',
  lead: 'What our sleep clinic hears every week, checked against the research.',
  heads: ['What people say', 'What the research says'] as const,
  rows: [
    [
      'You can catch up on sleep at the weekend',
      'A lie-in eases the tiredness, not a week of short nights.',
    ],
    ['Older adults need less sleep', 'Adults of every age need seven to nine hours a night.'],
    ['A nightcap helps you sleep', 'Alcohol sends you off faster, then breaks up deep sleep.'],
    ['Snoring is harmless', 'Loud, regular snoring can be a sign of sleep apnoea.'],
    ['Screens only matter for children', 'Bright screens late at night delay sleep at any age.'],
  ] as const,
  source: 'Source: NHS sleep guidance and the Sleep Charity, 2026.',
};

/** The myths and facts as rows under two quiet column names: each myth struck through in the quieter ink, its fact in
 *  bold beside a tick in an accent disc, a hairline over each row. */
function mythRows(k: Kit, x: number, y: number, w: number, h: number, units: number): Element[] {
  const { u } = k;
  const gap = u * 4;
  const mythW = (w - gap) * 0.42;
  const fx = x + mythW + gap;
  const d = u * units * 1.35;
  const tx = fx + d + u * 2.5;
  const tw = x + w - tx;
  const rowsTop = y + u * 6;
  const rowH = (y + h - rowsTop) / MYTHS.rows.length;
  return [
    kicker(k, x, y, mythW, MYTHS.heads[0]),
    kicker(k, fx, y, w - mythW - gap, MYTHS.heads[1]),
    ...fitRows(k, rowsTop, rowH, units, (at) =>
      MYTHS.rows.map(([myth, fact], i) => {
        const ry = rowsTop + i * rowH;
        const pad = Math.min(u * 2.5, rowH * 0.15);
        const f = block(k, tx, ry + pad, tw, fact, bold(k, at));
        return [
          hairline(k, x, ry, w),
          muted(block(k, x, ry + pad, mythW, myth, { ...type(k, at), textStrikethrough: true })),
          f,
          // After the fact, so an agent reads the fact as a line of the list and not a bullet point.
          ...accentTick(k, fx, ry + pad + (u * at * LINE - d) / 2, d, 0.6),
        ];
      }),
    ),
  ];
}

const source = (k: Kit, x: number, w: number, units = 2.4) =>
  muted(footBlock(k, x, w, MYTHS.source, type(k, units)));

/** Myths and Facts: a header line, the title and a lead, five myths each struck through beside the fact that sets it
 *  right, and the source at the foot. */
export function mythsFacts(k: Kit): Element[] {
  const { width: W, height: H } = k.box;
  const { u } = k;
  const shape = shapeOf(k);
  const top = header(k, ...MYTHS.header);
  if (shape === 'wide') {
    const colW = W * 0.32;
    const rx = W * 0.38;
    const head = intro(k, 0, u * 12, colW, MYTHS.title, 7, MYTHS.lead, 3.1);
    return [
      ...top,
      ...head.els,
      // The source at the column's foot, level with the last fact, so the column holds its full height.
      muted(footBlock(k, 0, colW, MYTHS.source, type(k, 2.4))),
      ...mythRows(k, rx, u * 12, W - rx, H - u * 12, 2.7),
    ];
  }
  const square = shape === 'square';
  const roomy = H / u >= 140;
  const head = square
    ? intro(k, 0, u * 11, W, MYTHS.title, 6, MYTHS.lead, 2.8)
    : intro(k, 0, u * 11, W, MYTHS.title, roomy ? 8.4 : 7.4, MYTHS.lead, 3.2);
  const rowsTop = head.bottom + u * (square ? 5 : 7);
  const foot = u * (square ? 7 : 9);
  const h = H - foot - rowsTop;
  return [
    ...top,
    ...head.els,
    ...mythRows(k, 0, rowsTop, W, h, square ? 2.6 : roomy ? 3.2 : 3),
    source(k, 0, W, square ? 2.3 : 2.4),
  ];
}
