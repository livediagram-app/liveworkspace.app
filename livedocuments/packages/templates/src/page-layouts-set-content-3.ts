// The last Content infographic layouts (Work Tracker 1741): the ideas worth keeping from a talk, book or report, and an
// explainer in columns (a claim as its headline, the why in two columns, a pull quote and the gist in three facts),
// and the catalogue entries for all seven.
import type { Element } from '@livedocuments/document';
import { kit, type Kit, type LayoutBox } from './page-layout-kit';
import type { PageLayout } from './page-layouts';
import { hairline, muted } from './slide-layout-kit';
import { bold, header, kicker, shapeOf, type } from './page-layout-tall-kit';
import {
  below,
  block,
  footBlock,
  intro,
  mythsFacts,
  panel,
  questionsPage,
  topTips,
} from './page-layouts-set-content';
import { glossaryPage, valuesPage } from './page-layouts-set-content-2';

export type ContentSetLayoutId =
  | 'top-tips'
  | 'questions'
  | 'explain-myths-facts'
  | 'explain-glossary'
  | 'values'
  | 'key-ideas'
  | 'explainer';

// ---------- Key Ideas: the ideas worth keeping, each explained, and the whole in one line.

export const IDEAS = {
  eyebrow: 'Notes from the talk · Hartley Library, 12 March',
  title: 'Three habit ideas worth keeping',
  lead: 'From Dr Lena Moss on why small changes last when big ones fade.',
  ideas: [
    [
      'Make it smaller than you think',
      'Two minutes a day beats an hour you skip. Shrink the habit until it is too easy to say no to.',
    ],
    [
      'Tie it to what you already do',
      'After I pour my coffee, I write one line. The old habit becomes the reminder for the new one.',
    ],
    [
      'Count the days, not the results',
      'A streak on the calendar keeps you going long before the results begin to show.',
    ],
  ] as const,
  gist: { kicker: 'In one line', line: 'Start tiny, tie it to your day and count the days.' },
};

/** The gist on a soft panel: a kicker and the line in bold. Returns it and its height. */
function gistPanel(k: Kit, x: number, y: number, w: number, units: number) {
  const { u } = k;
  const pad = u * 3.5;
  const line = block(k, x + pad, y + pad + u * 5.5, w - pad * 2, IDEAS.gist.line, bold(k, units));
  const h = below(k, line) - y + pad;
  return {
    els: [panel(k, x, y, w, h), kicker(k, x + pad, y + pad, w - pad * 2, IDEAS.gist.kicker), line],
    h,
  };
}

/** One idea: its number set large in the quieter ink, the idea in bold and a paragraph on it, beside the number
 *  (`across`) or under it. */
function idea(
  k: Kit,
  x: number,
  y: number,
  w: number,
  i: number,
  units: number,
  across: boolean,
): Element[] {
  const { u } = k;
  const [name, line] = IDEAS.ideas[i]!;
  const figUnits = units * 2.6;
  const numW = across ? u * figUnits * 1.1 : w;
  const tx = across ? x + numW + u * 3 : x;
  const ty = across ? y : y + u * figUnits * 1.25;
  const tw = x + w - tx;
  const t = block(k, tx, ty, tw, name, bold(k, units));
  return [
    muted(
      k.text(
        x,
        y - u * figUnits * 0.12,
        numW,
        u * figUnits * 1.25,
        String(i + 1),
        bold(k, figUnits),
      ),
    ),
    t,
    muted(block(k, tx, below(k, t) + u, tw, line, type(k, units * 0.72))),
  ];
}

/** Key Ideas: an eyebrow, the title and a lead, three ideas each under a large number, and the gist on a panel at the
 *  foot. */
export function keyIdeas(k: Kit): Element[] {
  const { width: W, height: H } = k.box;
  const { u } = k;
  const shape = shapeOf(k);
  const n = IDEAS.ideas.length;
  const eyebrow = kicker(k, 0, 0, W, IDEAS.eyebrow);
  if (shape === 'wide') {
    // The ideas side by side in three columns between the title and the gist.
    const head = intro(k, 0, u * 8, W * 0.66, IDEAS.title, 6.4, IDEAS.lead, 2.9);
    const gist = gistPanel(k, 0, H - gistPanel(k, 0, 0, W, 3.4).h, W, 3.4);
    const gap = u * 6;
    const cw = (W - gap * (n - 1)) / n;
    const colTop = head.bottom + u * 6;
    return [
      eyebrow,
      ...head.els,
      ...IDEAS.ideas.flatMap((_, i) => [
        hairline(k, i * (cw + gap), colTop, cw),
        ...idea(k, i * (cw + gap), colTop + u * 3, cw, i, 3.9, false),
      ]),
      ...gist.els,
    ];
  }
  const square = shape === 'square';
  const roomy = H / u >= 140;
  // A square drops the lead, so the ideas keep their room.
  const squareTitle = block(k, 0, u * 8, W, IDEAS.title, { ...bold(k, 6), textAlignY: 'top' });
  const head = square
    ? { els: [squareTitle], bottom: below(k, squareTitle) }
    : intro(k, 0, u * 8, W, IDEAS.title, roomy ? 9 : 7.8, IDEAS.lead, 3.3);
  const units = square ? 3.2 : roomy ? 4 : 3.7;
  const gistUnits = square ? 3.2 : 3.8;
  const gistY = H - gistPanel(k, 0, 0, W, gistUnits).h;
  const rowsTop = head.bottom + u * (square ? 5 : 7);
  const rowH = (gistY - u * 4 - rowsTop) / n;
  return [
    eyebrow,
    ...head.els,
    ...IDEAS.ideas.flatMap((_, i) => {
      const ry = rowsTop + i * rowH;
      return [hairline(k, 0, ry, W), ...idea(k, 0, ry + u * 3, W, i, units, true)];
    }),
    ...gistPanel(k, 0, gistY, W, gistUnits).els,
  ];
}

// ---------- Explainer: a claim as the headline, the why in two columns, a pull quote and the gist in three facts.

export const EXPLAINER = {
  header: ['Fairshare Energy · Explained', 'March 2027'] as const,
  title: 'Why your bill changes on 1 April',
  standfirst:
    'The price cap moves every three months. Here is what April’s change means for a typical home.',
  body: [
    'Every three months the regulator sets the most a supplier may charge for each unit of gas and electricity, and for the standing charge: the daily fee for being connected.',
    'From 1 April the unit price falls by 4%, but the standing charge rises by 9p a day. A home that uses a lot will pay less; a small flat that uses little may pay a little more.',
    'Your direct debit is worked out from a year of use, so one cold month does not move it. We will always write to you before it changes.',
  ] as const,
  quote: '“A home that uses very little may pay a little more.”',
  short: {
    kicker: 'In short',
    facts: [
      ['Unit price', 'Down 4%'],
      ['Standing charge', 'Up 9p a day'],
      ['A typical home', '£38 less a year'],
    ] as const,
  },
  source: 'Source: Ofgem energy price cap from 1 April 2027.',
};

/** The paragraphs down a column, a gap between each. */
function paragraphs(k: Kit, x: number, y: number, w: number, units: number): Element[] {
  let at = y;
  return EXPLAINER.body.map((p) => {
    const el = block(k, x, at, w, p, type(k, units));
    at = below(k, el) + k.u * 2.2;
    return el;
  });
}

/** The side column: the pull quote in bold (unless `withQuote` is false), then In Short on a soft panel, three
 *  labelled facts down it. */
function sideColumn(
  k: Kit,
  x: number,
  y: number,
  w: number,
  units: number,
  withQuote = true,
): Element[] {
  const { u } = k;
  const quote = withQuote ? [block(k, x, y, w, EXPLAINER.quote, bold(k, units * 1.45))] : [];
  const py = quote[0] ? below(k, quote[0]) + u * 5 : y;
  const pad = u * 3.5;
  const iw = w - pad * 2;
  let at = py + pad + u * 6;
  const rows = EXPLAINER.short.facts.flatMap(([label, value]) => {
    const l = muted(block(k, x + pad, at, iw, label, type(k, units * 0.86)));
    const v = block(k, x + pad, below(k, l), iw, value, bold(k, units * 1.2));
    at = below(k, v) + u * 2.5;
    return [l, v];
  });
  const h = at - u * 2.5 - py + pad;
  return [
    ...quote,
    panel(k, x, py, w, h),
    kicker(k, x + pad, py + pad, iw, EXPLAINER.short.kicker),
    ...rows,
  ];
}

/** Explainer: a header line, the claim as the headline and a standfirst, the why in two columns of paragraphs, a pull
 *  quote, In Short on a panel and the source at the foot. */
export function explainerPage(k: Kit): Element[] {
  const { width: W, height: H } = k.box;
  const { u } = k;
  const shape = shapeOf(k);
  const top = header(k, ...EXPLAINER.header);
  const source = (x: number, w: number, units: number) =>
    muted(footBlock(k, x, w, EXPLAINER.source, type(k, units)));
  // The two columns at the largest type up to `units` that ends them above `end` (down to 75% of it).
  const columns = (
    x: number,
    y: number,
    cw: number,
    gap: number,
    units: number,
    end: number,
    withQuote = true,
  ) => {
    for (let at = units; ; at = Math.max(units * 0.75, at * 0.95)) {
      const els = [
        ...paragraphs(k, x, y, cw, at),
        ...sideColumn(k, x + cw + gap, y, cw, at, withQuote),
      ];
      const last = Math.max(...els.map((el) => (el.type === 'text' ? below(k, el) : 0)));
      if (last <= end || at <= units * 0.75) return els;
    }
  };
  if (shape === 'wide') {
    // The headline, standfirst and quote down the left; the paragraphs and In Short beside them.
    const colW = W * 0.32;
    const gap = u * 5;
    const rx = colW + u * 6;
    const cw = (W - rx - gap) / 2;
    const head = intro(k, 0, u * 12, colW, EXPLAINER.title, 6.6, EXPLAINER.standfirst, 3);
    // The quote under the standfirst holds the left column; the paragraphs and In Short fill the two beside it.
    const quote = block(k, 0, head.bottom + u * 6, colW, EXPLAINER.quote, bold(k, 3.6));
    return [
      ...top,
      ...head.els,
      quote,
      ...columns(rx, u * 12, cw, gap, 3, H - u * 2, false),
      source(0, colW, 2.2),
    ];
  }
  const square = shape === 'square';
  const roomy = H / u >= 140;
  const head = square
    ? intro(k, 0, u * 11, W, EXPLAINER.title, 6, EXPLAINER.standfirst, 2.8)
    : intro(
        k,
        0,
        u * 11,
        W,
        EXPLAINER.title,
        roomy ? 8.6 : 7.6,
        EXPLAINER.standfirst,
        roomy ? 3.6 : 3.3,
      );
  const colsTop = head.bottom + u * (square ? 4 : 6);
  const gap = u * 6;
  const cw = (W - gap) / 2;
  const units = square ? 2.3 : roomy ? 2.8 : 2.6;
  return [
    ...top,
    ...head.els,
    hairline(k, 0, colsTop - u * 2, W),
    ...columns(0, colsTop + u * 1.5, cw, gap, units, H - u * 8),
    source(0, W, square ? 2.2 : 2.4),
  ];
}

// The Content infographic layouts. Top Tips, Questions and Answers, Myths and Facts, Glossary and Our Values keep their
// ids, rebuilt here; each says what it is, when to reach for it, when not to and what to fill in.
export const CONTENT_SET_LAYOUTS: readonly PageLayout[] = [
  {
    id: 'top-tips',
    category: 'content',
    label: 'Top Tips',
    description: 'The tip that matters most on a panel, then five more with a line of why',
    whenToUse:
      'Advice to act on. Not steps in order (Steps). Fill title, lead, a top tip, 5 tips, each why.',
    build: (b: LayoutBox) => topTips(kit(b)),
  },
  {
    id: 'questions',
    category: 'content',
    label: 'Questions and Answers',
    description: 'The most asked question on a panel, four more, and where to ask',
    whenToUse:
      'An FAQ. Not one question (Big Question). Fill title, lead, 5 questions with their answers.',
    build: (b: LayoutBox) => questionsPage(kit(b)),
  },
  {
    id: 'explain-myths-facts',
    category: 'content',
    label: 'Myths and Facts',
    description: 'Five myths struck through, each beside the fact that sets it right',
    whenToUse:
      'Correcting beliefs. Not pros and cons. Fill title, lead, 5 myths, each with its fact.',
    build: (b: LayoutBox) => mythsFacts(kit(b)),
  },
  {
    id: 'explain-glossary',
    category: 'content',
    label: 'Glossary',
    description: 'Eight terms A to Z in plain words, the one to learn first marked',
    whenToUse:
      'Jargon explained. Not one idea. Fill title, lead, 8 terms A to Z: letter, term, meaning.',
    build: (b: LayoutBox) => glossaryPage(kit(b)),
  },
  {
    id: 'values',
    category: 'content',
    label: 'Our Values',
    description: 'Five values, each with what it looks like and what it never does',
    whenToUse:
      "A team's values. Not tips. Fill title, lead, 5 values: name, what we do, what we never.",
    build: (b: LayoutBox) => valuesPage(kit(b)),
  },
  {
    id: 'key-ideas',
    category: 'content',
    label: 'Key Ideas',
    description: 'Three ideas under large numbers, each explained, and the gist in one line',
    whenToUse:
      'Ideas from a talk or book. Not advice (Top Tips). Fill title, lead, 3 ideas, the gist.',
    build: (b: LayoutBox) => keyIdeas(kit(b)),
  },
  {
    id: 'explainer',
    category: 'content',
    label: 'Explainer',
    description: 'A claim as the headline, the why in two columns, a quote and the gist',
    whenToUse:
      'Explaining a change. Not a list. Fill title, standfirst, 3 paragraphs, quote, 3 facts.',
    build: (b: LayoutBox) => explainerPage(kit(b)),
  },
];
