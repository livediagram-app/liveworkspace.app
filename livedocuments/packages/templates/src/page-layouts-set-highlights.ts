// The Highlights infographic layouts built for Work Tracker 1742 (docs/specs/007-editor/pages-mode.md "Layouts",
// Highlights): the page that makes one thing stand out (someone's words, a surprising figure, customers' words, the
// takeaway, news, who backs you, a colleague worth thanking), each led by that one thing set as large as the page
// allows. Pure builders on the page kit, the tall-page parts (page-layout-tall-kit.ts) and the Content set's stacking
// parts (each text's box as tall as its words), laid out in units of the page's short side, so a tall page, a square and
// a landscape page each get their own arrangement. The accent is one shape (the Bold preset): a quote disc or a pill
// naming what the page is. This file holds the shared parts, Quote, Did You Know? and Testimonials; -highlights-2.ts
// and -highlights-3.ts the rest.
import type { Element, TextElement } from '@livedocuments/document';
import { figureTextScale, type Kit } from './page-layout-kit';
import { hairline, labelPx, muted, quoteMarkDisc, tagPill } from './slide-layout-kit';
import { bold, facts, header, kicker, roundPhoto, shapeOf, type } from './page-layout-tall-kit';
import {
  below,
  block,
  fitRows,
  footBlock,
  intro,
  panel,
  stackedFacts,
} from './page-layouts-set-content';

/** The largest type from `max` down (in 5% steps, to `min`) at which `fits` holds: the one thing set as large as the
 *  room under it allows, so longer words written in are set smaller rather than pushed off the page. */
export function largest(max: number, min: number, fits: (units: number) => boolean): number {
  for (let at = max; ; at = Math.max(min, at * 0.95)) {
    if (at <= min || fits(at)) return at;
  }
}

/** A figure in bold, as large as `units` or as one line of it fits `w` (whichever is smaller), its box as tall as its
 *  line: a figure is one word, so the canvas would break it between characters rather than wrap it. */
export function figure(
  k: Kit,
  x: number,
  y: number,
  w: number,
  label: string,
  units: number,
): TextElement {
  const props = bold(k, units);
  return block(k, x, y, w, label, {
    ...props,
    textScale: Math.min(props.textScale, figureTextScale(w, label)),
  });
}

/** An accent pill at (x, y) naming what the page is (Did you know?, New, Key takeaway), wide enough for its words on
 *  one line at its label size. */
export function accentPill(k: Kit, x: number, y: number, label: string, units = 2.7) {
  const { u } = k;
  const px = labelPx(k, units);
  // Bold capitals and lower case average about 0.62 of the size; the pill's own padding either side.
  const w = Math.ceil(label.length * px * 0.62 + u * 6);
  return tagPill(k, 'accent', x, y, w, u * units * 2.2, label, { textSize: px });
}

/** A signature: a round photo `d` across, the name in bold and who they are quieter beside it, level with its middle.
 *  Returns it and where it ends. */
export function signature(
  k: Kit,
  x: number,
  y: number,
  w: number,
  d: number,
  name: string,
  role: string,
  units: number,
) {
  const { u } = k;
  const tx = x + d + u * 3.5;
  const tw = x + w - tx;
  const n = block(k, tx, 0, tw, name, bold(k, units));
  const r = muted(block(k, tx, 0, tw, role, type(k, units * 0.8)));
  const textH = n.height + r.height;
  const top = y + Math.max(0, (d - textH) / 2);
  const ny = Math.round(k.box.y + top);
  return {
    els: [roundPhoto(k, x, y, d), { ...n, y: ny }, { ...r, y: ny + n.height }] as Element[],
    bottom: Math.max(y + d, top + textH),
  };
}

// ---------- Quote: someone's words carry the message.

export const QUOTE = {
  header: ['Hartley Hospice · Volunteers’ Week', 'June 2027'] as const,
  quote: 'You don’t need special skills. You need to turn up, and to listen.',
  lead: 'Why Margaret has given every Tuesday to the hospice for eighteen years.',
  name: 'Margaret Hale',
  role: 'Day hospice volunteer since 2009',
  facts: [
    ['Volunteers', '340'],
    ['Hours given', '41,000 a year'],
    ['Join them', 'hartley.org/give'],
  ] as const,
};

/** The disc and the quote at the largest type up to `max` that ends above `end`. */
function quoteStack(k: Kit, x: number, y: number, w: number, end: number, max: number): Element[] {
  const { u } = k;
  const d = u * Math.min(12, max * 1.3);
  const qy = y + d + u * 4;
  const build = (at: number) => block(k, x, qy, w, QUOTE.quote, bold(k, at));
  const at = largest(max, max * 0.55, (units) => below(k, build(units)) <= end);
  // What room the quote leaves at its largest is shared above and below it, so the stack sits in the middle of its room
  // rather than leave a gap under it.
  const quote = build(at);
  const drop = Math.max(0, (end - below(k, quote)) / 2);
  return [...quoteMarkDisc(k, x, y + drop, d), { ...quote, y: Math.round(quote.y + drop) }];
}

/** Quote: a header line, a quote mark in an accent disc, the quote set huge, a lead, the signature and three facts. */
export function quotePage(k: Kit): Element[] {
  const { width: W, height: H } = k.box;
  const { u } = k;
  const shape = shapeOf(k);
  const top = header(k, ...QUOTE.header);
  if (shape === 'wide') {
    // The quote down the left; the lead, signature and facts down the right.
    const colW = W * 0.58;
    const rx = W * 0.65;
    const rw = W - rx;
    const lead = muted(block(k, rx, u * 14, rw, QUOTE.lead, type(k, 3.1)));
    const sig = signature(k, rx, below(k, lead) + u * 7, rw, u * 14, QUOTE.name, QUOTE.role, 3.2);
    return [
      ...top,
      ...quoteStack(k, 0, u * 14, colW, H, 10),
      lead,
      hairline(k, rx, below(k, lead) + u * 3.5, rw),
      ...sig.els,
      ...stackedFacts(k, rx, sig.bottom + u * 7, rw, QUOTE.facts, H),
    ];
  }
  if (shape === 'square') {
    // The facts give way: the words, why they matter and who said them, the lead over the signature as on a tall page.
    const d = u * 13;
    const sigY = H - d;
    const lead = muted(block(k, 0, 0, W * 0.9, QUOTE.lead, type(k, 3.2)));
    const leadY = Math.round(k.box.y + sigY - u * 8 - lead.height);
    return [
      ...top,
      ...quoteStack(k, 0, u * 12, W, leadY - k.box.y - u * 5, 13),
      { ...lead, y: leadY },
      hairline(k, 0, sigY - u * 4, W),
      ...signature(k, 0, sigY, W, d, QUOTE.name, QUOTE.role, 3.4).els,
    ];
  }
  const roomy = H / u >= 140;
  const d = u * 14;
  const factsY = H - u * 10;
  const sigY = factsY - u * 10 - d;
  // The lead sits over the signature, why it matters beside who said it; the quote takes the room above.
  const lead = muted(block(k, 0, 0, W * 0.9, QUOTE.lead, type(k, roomy ? 3.4 : 3.2)));
  const leadY = Math.round(k.box.y + sigY - u * 8 - lead.height);
  return [
    ...top,
    ...quoteStack(k, 0, u * 14, W, leadY - k.box.y - u * 6, roomy ? 12 : 11),
    { ...lead, y: leadY },
    hairline(k, 0, sigY - u * 4, W),
    ...signature(k, 0, sigY, W, d, QUOTE.name, QUOTE.role, 3.4).els,
    ...facts(k, 0, factsY, W, QUOTE.facts),
  ];
}

// ---------- Did You Know?: one surprising figure that makes people stop.

export const FACT = {
  header: ['Westbrook Water · Save Water Week', 'Fact 3 of 5'] as const,
  tag: 'Did you know?',
  figure: '5,500',
  fact: 'litres a year drip from one leaking tap: enough for seventy baths.',
  lead: 'Most leaks are a worn washer that costs under £2 and ten minutes to change.',
  listKicker: 'Around your home',
  rows: [
    ['A dripping tap', '15 litres a day'],
    ['A tap left on while brushing', '6 litres a minute'],
    ['A leaking toilet', '400 litres a day'],
  ] as const,
  source: 'Source: Waterwise, water use at home, 2026.',
};

/** The pill, the figure as wide as `w` allows (up to `figUnits`), the fact in bold straight under it and the lead
 *  (unless `leadUnits` is 0). Returns them and where they end. */
function factStack(
  k: Kit,
  x: number,
  y: number,
  w: number,
  figUnits: number,
  factUnits: number,
  leadUnits: number,
) {
  const { u } = k;
  const pill = accentPill(k, x, y, FACT.tag);
  const fig = figure(k, x, y + pill.height + u * 2, w, FACT.figure, figUnits);
  const fact = block(k, x, below(k, fig), w, FACT.fact, bold(k, factUnits));
  const lead = leadUnits
    ? [muted(block(k, x, below(k, fact) + u * 3, w * 0.92, FACT.lead, type(k, leadUnits)))]
    : [];
  const els: Element[] = [pill, fig, fact, ...lead];
  return { els, bottom: below(k, lead[0] ?? fact) };
}

/** The comparison rows from `y` to `end`: a kicker, then each thing in bold and its figure quieter, set right, under
 *  a hairline. */
function factRows(k: Kit, x: number, y: number, w: number, end: number, units: number) {
  const { u } = k;
  const rowsTop = y + u * 6.5;
  // A narrow column (a landscape page's) sets each figure under its thing rather than beside it.
  const stacked = w < u * 70;
  const rowH = Math.min(u * (stacked ? 20 : 14), (end - rowsTop) / FACT.rows.length);
  const valueW = w * 0.4;
  return [
    kicker(k, x, y, w, FACT.listKicker),
    ...fitRows(k, rowsTop, rowH, units, (at) =>
      FACT.rows.map(([thing, value], i) => {
        const ry = rowsTop + i * rowH;
        const pad = Math.min(u * 2.5, rowH * 0.2);
        const t = block(k, x, ry + pad, stacked ? w : w - valueW - u * 3, thing, bold(k, at));
        return [
          hairline(k, x, ry, w),
          t,
          muted(
            stacked
              ? block(k, x, below(k, t) + u * 0.5, w, value, type(k, at))
              : block(k, x + w - valueW, ry + pad, valueW, value, {
                  ...type(k, at),
                  textAlignX: 'right',
                }),
          ),
        ];
      }),
    ),
  ];
}

const factSource = (k: Kit, x: number, w: number, units: number) =>
  muted(footBlock(k, x, w, FACT.source, type(k, units)));

/** Did You Know?: a header line, an accent pill, the figure set as wide as the page, what it means, a lead, three
 *  figures to compare it with and the source. */
export function didYouKnowPage(k: Kit): Element[] {
  const { width: W, height: H } = k.box;
  const { u } = k;
  const shape = shapeOf(k);
  const top = header(k, ...FACT.header);
  if (shape === 'wide') {
    const colW = W * 0.5;
    const rx = W * 0.58;
    const stack = factStack(k, 0, u * 14, colW, 30, 4.6, 3);
    return [
      ...top,
      ...stack.els,
      ...factRows(k, rx, u * 14, W - rx, H, 3.2),
      // The source at the left column's foot, so the column holds its full height.
      factSource(k, 0, colW, 2.3),
    ];
  }
  const square = shape === 'square';
  const roomy = H / u >= 140;
  const stack = square
    ? factStack(k, 0, u * 12, W, 24, 4.6, 0)
    : factStack(k, 0, u * 14, W, 30, roomy ? 5.4 : 5, roomy ? 3.4 : 3.2);
  const rowsY = stack.bottom + u * (square ? 6 : 9);
  return [
    ...top,
    ...stack.els,
    ...factRows(k, 0, rowsY, W, H - u * 8, square ? 3 : roomy ? 3.4 : 3.2),
    factSource(k, 0, W, square ? 2.2 : 2.4),
  ];
}

// ---------- Testimonials: customers' own words, the strongest leading.

export const REVIEWS = {
  header: ['Little Oak Nursery · Parents', '2026 reviews'] as const,
  title: 'What parents say about Little Oak',
  lead: 'From the 212 families who reviewed us on Google this year.',
  top: {
    quote:
      'Our son walks in every morning without looking back. The staff know him better than we expected anyone could.',
    name: 'Hannah Price',
    role: 'Mum of Theo, 3',
  },
  more: [
    [
      'Daily photos and notes mean I never miss a first, even on my longest shifts.',
      'Sam Okoro',
      'Dad of Ada, 2',
    ],
    [
      'They helped us through potty training with far more patience than we had.',
      'Priya Nair',
      'Mum of Kiran, 4',
    ],
  ] as const,
  facts: [
    ['Rated', '4.9 out of 5'],
    ['Ofsted', 'Outstanding'],
    ['Come and visit', 'Any weekday'],
  ] as const,
};

/** The strongest quote on a soft panel: a quote mark in an accent disc, the words in bold and the signature. */
function topReview(k: Kit, x: number, y: number, w: number, units: number) {
  const { u } = k;
  const pad = u * 4;
  const d = u * units * 1.8;
  const q = block(
    k,
    x + pad,
    y + pad + d + u * 2.5,
    w - pad * 2,
    REVIEWS.top.quote,
    bold(k, units),
  );
  const sig = signature(
    k,
    x + pad,
    below(k, q) + u * 3.5,
    w - pad * 2,
    u * units * 2.2,
    REVIEWS.top.name,
    REVIEWS.top.role,
    units * 0.72,
  );
  const h = sig.bottom - y + pad;
  return {
    els: [panel(k, x, y, w, h), ...quoteMarkDisc(k, x + pad, y + pad, d), q, ...sig.els],
    h,
  };
}

/** A shorter quote: its words, then the name in bold and who they are, quieter, under them. */
function review(k: Kit, x: number, y: number, w: number, i: number, units: number): Element[] {
  const [quote, name, role] = REVIEWS.more[i]!;
  const q = block(k, x, y, w, quote, type(k, units));
  const n = block(k, x, below(k, q) + k.u * 1.5, w, name, bold(k, units * 0.8));
  return [q, n, muted(block(k, x, below(k, n), w, role, type(k, units * 0.72)))];
}

/** The shorter quotes down a column from `y`, a hairline over each, sharing the room to `end`. */
function reviewRows(k: Kit, x: number, y: number, w: number, end: number, units: number) {
  const n = REVIEWS.more.length;
  const rowH = Math.min(k.u * 24, (end - y) / n);
  const pad = Math.min(k.u * 3, rowH * 0.15);
  return fitRows(k, y, rowH, units, (at) =>
    REVIEWS.more.map((_, i) => [
      hairline(k, x, y + i * rowH, w),
      ...review(k, x, y + i * rowH + pad, w, i, at),
    ]),
  );
}

/** Testimonials: a header line, the title and a lead, the strongest quote on a panel, two more under hairlines and
 *  the rating at the foot. */
export function testimonialsPage(k: Kit): Element[] {
  const { width: W, height: H } = k.box;
  const { u } = k;
  const shape = shapeOf(k);
  const top = header(k, ...REVIEWS.header);
  if (shape === 'wide') {
    const colW = W * 0.34;
    const rx = W * 0.4;
    const head = intro(k, 0, u * 12, colW, REVIEWS.title, 6.6, REVIEWS.lead, 3.1);
    const first = topReview(k, rx, u * 12, W - rx, 3.4);
    const rowsTop = u * 16 + first.h;
    return [
      ...top,
      ...head.els,
      ...stackedFacts(k, 0, head.bottom + u * 8, colW, REVIEWS.facts, H),
      ...first.els,
      ...reviewRows(k, rx, rowsTop, W - rx, H, 2.9),
    ];
  }
  if (shape === 'square') {
    // The lead and facts give way; the two shorter quotes sit side by side, the quotes set large enough to fill it.
    const title = block(k, 0, u * 11, W, REVIEWS.title, bold(k, 5.2));
    const first = topReview(k, 0, below(k, title) + u * 4, W, 3.6);
    const gridTop = below(k, title) + u * 8 + first.h;
    const gap = u * 6;
    const cw = (W - gap) / 2;
    const grid = fitRows(k, gridTop, H - gridTop, 3.4, (at) => [
      REVIEWS.more.flatMap((_, i) => [
        hairline(k, i * (cw + gap), gridTop, cw),
        ...review(k, i * (cw + gap), gridTop + u * 3, cw, i, at),
      ]),
    ]);
    // The room the two quotes leave is shared above and below them, so the foot is not left empty.
    const end = Math.max(...grid.filter((el) => el.type === 'text').map((el) => below(k, el)));
    const drop = Math.floor(Math.max(0, (H - end) / 2 - 1));
    const lowered = grid.map((el) => ('y' in el ? { ...el, y: el.y + drop } : el)) as Element[];
    return [...top, title, ...first.els, ...lowered];
  }
  const roomy = H / u >= 140;
  const head = intro(k, 0, u * 10, W, REVIEWS.title, roomy ? 7.4 : 6.8, REVIEWS.lead, 3.2);
  const first = topReview(k, 0, head.bottom + u * 4, W, roomy ? 3.7 : 3.4);
  const rowsTop = head.bottom + u * 7 + first.h;
  return [
    ...top,
    ...head.els,
    ...first.els,
    ...reviewRows(k, 0, rowsTop, W, H - u * 15, roomy ? 3.4 : 3.2),
    ...facts(k, 0, H - u * 10, W, REVIEWS.facts),
  ];
}
