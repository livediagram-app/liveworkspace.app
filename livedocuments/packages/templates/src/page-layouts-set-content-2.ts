// More Content infographic layouts (Work Tracker 1741, page-layouts-set-content.ts has the shared parts): a glossary of
// the words a topic depends on, one marked to learn first, and a team's values, each with what it looks like and what
// it never looks like.
import type { Element } from '@livedocuments/document';
import type { Kit } from './page-layout-kit';
import { accentNumber, hairline, muted } from './slide-layout-kit';
import { bold, display, header, kicker, shapeOf, type } from './page-layout-tall-kit';
import { below, block, fitRows, intro, panel } from './page-layouts-set-content';

// ---------- Glossary: the words a topic depends on, A to Z, one to learn first.

// A term: its letter, the term and what it means.
type Term = readonly [letter: string, term: string, meaning: string];
export const GLOSSARY = {
  header: ['Home Start · First-time buyers', 'Eight words to know'] as const,
  title: 'Mortgage words, in plain English',
  lead: 'The words a lender will use, and what each one means for you.',
  terms: [
    ['A', 'APR', 'The yearly cost of the loan, fees included, as one percentage.'],
    ['', 'Arrangement fee', 'What the lender charges to set the mortgage up.'],
    ['D', 'Deposit', 'The share of the price you pay yourself, often 5 to 10%.'],
    ['F', 'Fixed rate', 'Your payment stays the same for a set number of years.'],
    [
      'L',
      'Loan to value',
      'The loan as a share of the price: the lower it is, the better your rate.',
    ],
    ['R', 'Remortgage', 'Moving your loan to a new deal when the old one ends.'],
    ['S', 'Stamp duty', 'A tax on buying a home; first homes often pay less or none.'],
    ['T', 'Term', 'How many years you take to pay the loan back, often 25.'],
  ] as readonly Term[],
  start: 'Start here',
};
// The term to learn first: its row on a soft panel, its letter in an accent disc, Start Here beside it.
const START = 2;

/** Terms down a column, a hairline over each: its letter large in the quieter ink (only where the letter changes), the
 *  term in bold and its meaning; the term to learn first on a soft panel with a Start Here pill. */
function termRows(
  k: Kit,
  x: number,
  y: number,
  w: number,
  terms: readonly Term[],
  offset: number,
  rowH: number,
  units: number,
  beside = false,
): Element[] {
  const { u } = k;
  const letterW = u * units * 2.6;
  const tx = x + letterW;
  // Beside: the term in a column of its own, its meaning to the right; else the meaning under the term.
  const termW = beside ? (w - letterW) * 0.34 : w - letterW;
  const mx = beside ? tx + termW + u * 3 : tx;
  const mw = x + w - mx;
  return fitRows(k, y, rowH, units, (at) =>
    terms.map(([letter, term, meaning], i) => {
      const ry = y + i * rowH;
      const pad = Math.min(u * 2.2, rowH * 0.14);
      const here = offset + i === START;
      const sideW = w - letterW - u * 3;
      const startW = u * 17;
      const t = block(
        k,
        tx,
        ry + pad,
        beside ? termW : sideW - (here ? startW : 0),
        term,
        bold(k, at),
      );
      const d = u * at * 2;
      return [
        hairline(k, x, ry, w),
        // The term to learn first sits on a soft panel from its words to the column's edge, its letter left clear.
        ...(here
          ? [panel(k, tx - u * 2.5, ry + u * 0.8, x + w - tx + u * 2.5, rowH - u * 1.6)]
          : []),
        // Its letter large in the quieter ink; the term to learn first's in an accent disc.
        ...(here
          ? [accentNumber(k, x, ry + pad + (u * at * 1.25 - d) / 2, d, letter)]
          : letter
            ? [muted(display(k, x, ry + pad - u * 0.6, letterW, u * at * 2.2, letter, at * 1.7))]
            : []),
        t,
        // Start Here: a kicker under the term (beside its meaning) or at the right of its line, inset from the panel's edge.
        ...(here
          ? [
              beside
                ? kicker(k, tx, below(k, t) + u * 0.5, termW, GLOSSARY.start)
                : kicker(k, tx + sideW - startW + u, ry + pad, startW, GLOSSARY.start, true),
            ]
          : []),
        block(
          k,
          mx,
          beside ? ry + pad : Math.max(below(k, t), here ? ry + pad + u * 4.5 : 0) + u * 0.4,
          mw,
          meaning,
          type(k, at * (beside ? 0.9 : 0.8)),
        ),
      ];
    }),
  );
}

/** Glossary: a header line, the title and a lead, and eight terms A to Z under hairlines, the one to learn first
 *  marked. */
export function glossaryPage(k: Kit): Element[] {
  const { width: W, height: H } = k.box;
  const { u } = k;
  const shape = shapeOf(k);
  const top = header(k, ...GLOSSARY.header);
  const terms = GLOSSARY.terms;
  const n = terms.length;
  if (shape !== 'tall') {
    // A square or landscape page: the title across the top, two columns of four reading down.
    const wide = shape === 'wide';
    const head = wide
      ? intro(k, 0, u * 11, W * 0.62, GLOSSARY.title, 6, GLOSSARY.lead, 2.8, W * 0.7)
      : intro(k, 0, u * 11, W, GLOSSARY.title, 6, GLOSSARY.lead, 2.8);
    const rowsTop = head.bottom + u * 4;
    const gap = u * 6;
    const cw = (W - gap) / 2;
    const rowH = (H - rowsTop) / (n / 2);
    return [
      ...top,
      ...head.els,
      ...termRows(k, 0, rowsTop, cw, terms.slice(0, n / 2), 0, rowH, 2.7),
      ...termRows(k, cw + gap, rowsTop, cw, terms.slice(n / 2), n / 2, rowH, 2.7),
    ];
  }
  const roomy = H / u >= 140;
  const head = intro(k, 0, u * 11, W, GLOSSARY.title, roomy ? 8.4 : 7.4, GLOSSARY.lead, 3.2);
  const rowsTop = head.bottom + u * 5;
  const rowH = Math.min(u * 17, (H - rowsTop) / n);
  return [
    ...top,
    ...head.els,
    ...termRows(k, 0, rowsTop, W, terms, 0, rowH, roomy ? 3.6 : 3.3, true),
  ];
}

// ---------- Our Values: what a team holds to, each with what it looks like and what it never does.

// A value: its name, what it looks like and what it never looks like.
type Value = readonly [name: string, does: string, never: string];
export const VALUES = {
  header: ['Open Kitchen · Our values', 'Agreed by our volunteers'] as const,
  title: 'Five things we hold to, every shift',
  lead: 'What each looks like on a busy Friday night, and what it never looks like.',
  heads: ['We do', 'We never'] as const,
  values: [
    [
      'Dignity first',
      'Serve every guest at a table, on a real plate',
      'Ask anyone to prove they need a meal',
    ],
    [
      'Nothing wasted',
      'Plan the menu from what the van brought',
      'Throw out food we could freeze or share',
    ],
    [
      'Everyone cooks',
      'Rotate jobs so we all learn the kitchen',
      'Keep the best jobs for the regulars',
    ],
    ['Say it straight', 'Tell guests early when a dish runs out', 'Promise what we cannot do'],
    ['Leave it better', 'Clean down and restock before we go', 'Leave a job for the next shift'],
  ] as readonly Value[],
};

/** The values as rows under quiet column names: each its number and name in bold, what it looks like in the theme's
 *  ink on a soft panel down the We Do column, and what it never looks like in the quieter ink, a hairline over each. */
function valueRows(k: Kit, y: number, h: number, units: number): Element[] {
  const { width: W } = k.box;
  const { u } = k;
  const gap = u * 4;
  const nameW = W * { tall: 0.34, square: 0.32, wide: 0.28 }[shapeOf(k)];
  const numW = u * 7;
  const colW = (W - nameW - gap * 2) / 2;
  const doX = nameW + gap;
  const neverX = doX + colW + gap;
  const rowsTop = y + u * 6.5;
  const rowH = (y + h - rowsTop) / VALUES.values.length;
  const inset = u * 2.5;
  return [
    // The We Do column on a soft panel down every row: what to do reads first.
    panel(k, doX - inset, y - u * 1.5, colW + inset * 2, h + u * 1.5),
    kicker(k, doX, y, colW, VALUES.heads[0]),
    kicker(k, neverX, y, colW, VALUES.heads[1]),
    ...fitRows(k, rowsTop, rowH, units, (at) =>
      VALUES.values.map(([name, does, never], i) => {
        const ry = rowsTop + i * rowH;
        const pad = Math.min(u * 2.5, rowH * 0.15);
        const nameText = block(k, numW, ry + pad, nameW - numW, name, bold(k, at * 1.1));
        const num = muted(
          k.text(0, ry + pad, numW, nameText.height, `0${i + 1}`, bold(k, at * 1.1)),
        );
        return [
          hairline(k, 0, ry, W),
          num,
          nameText,
          block(k, doX, ry + pad, colW, does, type(k, at)),
          muted(block(k, neverX, ry + pad, colW, never, type(k, at))),
        ];
      }),
    ),
  ];
}

/** Our Values: a header line, the title and a lead, and five values, each named with what it looks like and what it
 *  never looks like. */
export function valuesPage(k: Kit): Element[] {
  const { width: W, height: H } = k.box;
  const { u } = k;
  const shape = shapeOf(k);
  const top = header(k, ...VALUES.header);
  const tall = shape === 'tall';
  const roomy = H / u >= 140;
  // A square drops the lead, so the values keep their type.
  const squareTitle = block(k, 0, u * 11, W, VALUES.title, { ...bold(k, 6), textAlignY: 'top' });
  const head =
    shape === 'wide'
      ? intro(k, 0, u * 11, W * 0.62, VALUES.title, 6, VALUES.lead, 2.8, W * 0.7)
      : shape === 'square'
        ? { els: [squareTitle], bottom: below(k, squareTitle) }
        : intro(k, 0, u * 11, W, VALUES.title, roomy ? 8.4 : 7.4, VALUES.lead, 3.2);
  const rowsTop = head.bottom + u * (tall ? 7 : 5);
  return [
    ...top,
    ...head.els,
    ...valueRows(k, rowsTop, H - rowsTop, tall ? (roomy ? 3.1 : 2.9) : 2.9),
  ];
}
