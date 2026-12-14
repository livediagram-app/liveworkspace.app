// The Closing infographic layouts, part two (Work Tracker 1749; docs/specs/007-editor/pages-mode.md "Closing
// infographics"): Call to Action, the one thing to do now, and Thank You, thanks with what it made possible.
import type { Element } from '@livedocuments/document';
import type { Kit } from './page-layout-kit';
import { accentShape, hairline, labelPx, muted, tagPill } from './slide-layout-kit';
import { bold, header, kicker, shapeOf, type } from './page-layout-tall-kit';
import { below, block } from './page-layouts-set-content';
import { figure, largest } from './page-layouts-set-highlights';
import { spread } from './page-layouts-set-time-2';
import { balancedBlock } from './page-layouts-set-design-2';
import { displayFit, sideWidth, spreadRows, textAt } from './page-layouts-set-closing-2';

// ---------- Call to Action: the ask, the button and how it works.

export const ACTION = {
  header: ['Read With Us · Volunteers', 'Starts September'] as const,
  ask: 'Give one hour a week to help a child read',
  lead: 'Volunteers read with the same pupil every week, at a school near them.',
  button: 'Sign up at readwithus.org.uk',
  deadline: 'Places close on 31 July · 40 schools are waiting',
  how: 'How it works',
  steps: [
    ['1', 'Sign up online', 'Five minutes, no experience needed'],
    ['2', 'Train for a morning', 'Free sessions every Saturday in July'],
    ['3', 'Meet your reader', 'The same hour, the same day each week'],
  ] as const,
};

/** The button: a solid accent pill at (x, y) naming where to act, its words as large as up to `units` keeps them on
 *  one line inside `w`. */
function button(k: Kit, x: number, y: number, w: number, units: number) {
  const { u } = k;
  const label = ACTION.button;
  const wide = (a: number) => Math.ceil(label.length * labelPx(k, a) * 0.58 + u * 9);
  const a = largest(units, 2.2, (s) => wide(s) <= w);
  return tagPill(k, 'accent', x, y, Math.min(w, wide(a)), u * a * 2.6, label, {
    textSize: labelPx(k, a),
  });
}

/** One step of how it works from (x, y) across `w` at `units`: over a hairline its number in display type (quieter),
 *  its name in bold and a line (quieter). */
function howStep(k: Kit, i: number, x: number, y: number, w: number, units: number, bal: boolean) {
  const { u } = k;
  const [n, name, line] = ACTION.steps[i]!;
  const num = muted(block(k, x, y + u * 2, w, n, bold(k, units * 1.7)));
  const nm = textAt(k, bal, x, below(k, num) + u * 0.5, w, name, bold(k, units));
  const l = muted(textAt(k, bal, x, below(k, nm) + u * 0.6, w, line, type(k, units * 0.8)));
  return { els: [hairline(k, x, y, w), num, nm, l] as Element[], end: below(k, l) };
}

/** The ask in display type, a lead (where `withLead`), the button and the deadline, from (0, y) across `w`. */
function askBlock(k: Kit, w: number, max: number, lines: number, withLead: boolean) {
  const { u } = k;
  const ask = displayFit(k, 0, u * 11, w, ACTION.ask, max, lines);
  const els: Element[] = [ask];
  let y = below(k, ask) + u * 3;
  if (withLead) {
    const l = muted(balancedBlock(k, 0, y, w * 0.9, ACTION.lead, type(k, 3.5)));
    els.push(l);
    y = below(k, l) + u * 5;
  } else y += u * 2;
  const b = button(k, 0, y, w, 3.6);
  const d = muted(balancedBlock(k, 0, y + b.height + u * 2.5, w, ACTION.deadline, type(k, 2.9)));
  return { els: [...els, b, d], bottom: below(k, d) };
}

/** Call to Action: a header line, the ask in display type and a lead, a solid accent button naming where to act and
 *  the deadline, and how it works in three steps across the foot; a square and a landscape page set the ask, button and
 *  deadline down the left and the three steps down the right. */
export function callToActionPage(k: Kit): Element[] {
  const { width: W, height: H } = k.box;
  const { u } = k;
  const shape = shapeOf(k);
  const top = header(k, ...ACTION.header);
  const n = ACTION.steps.length;
  if (shape === 'tall') {
    const roomy = H / u >= 140;
    const head = askBlock(k, W * 0.94, roomy ? 10 : 9.2, 3, true);
    const gap = u * 4;
    const cw = (W - gap * (n - 1)) / n;
    const lay = (a: number, y: number, bal: boolean) =>
      ACTION.steps.map((_, i) => howStep(k, i, i * (cw + gap), y, cw, a, bal));
    // Measured balanced, as they are set: balancing may take a line more than the plain fit.
    const height = (a: number) => Math.max(...lay(a, 0, true).map((s) => s.end));
    const room = H - head.bottom - u * 14;
    const units = largest(roomy ? 4 : 3.6, 2.2, (a) => height(a) <= room);
    const y = H - Math.max(...lay(units, 0, true).map((st) => st.end));
    return [
      ...top,
      ...head.els,
      kicker(k, 0, y - u * 7, W, ACTION.how),
      ...lay(units, y, true).flatMap((s) => s.els),
    ];
  }
  const lw = sideWidth(k);
  // The ask as large as up to its size keeps the column's words above the page's foot.
  const at = (a: number) => askBlock(k, lw, a, 5, shape === 'wide');
  const head = at(largest(shape === 'wide' ? 7.6 : 7, 4, (a) => at(a).bottom <= H));
  const rx = lw + u * 7;
  const steps = spreadRows(n, u * 18, H, 3.8, u * 3, (i, a, y, bal) =>
    howStep(k, i, rx, y, W - rx, a, bal),
  );
  return [...top, ...head.els, kicker(k, rx, u * 11, W - rx, ACTION.how), ...steps];
}

// ---------- Thank You: the thanks, what it made possible and who to thank.

export const THANKS = {
  header: ['Ashby Food Bank · Winter appeal', 'January 2027'] as const,
  thanks: 'Thank you',
  line: 'To the 214 people and nine local firms who gave this winter. Here is what you made possible.',
  figures: [
    ['£12,480', 'raised for food and fuel'],
    ['3,100', 'meals cooked and served'],
    ['41', 'volunteers on the rota'],
  ] as const,
  special: 'With special thanks to',
  names: [
    'Hartley’s Bakery',
    'Ashby Rotary Club',
    'St Mary’s School',
    'Fernside Garage',
    'The Green Grocer',
    'Ashby Tennis Club',
  ] as const,
  sender: ['JM', 'Jo Marsh', 'Food bank coordinator'] as const,
};

/** "Thank you" from (0, y), as large as up to `max` keeps it to one line across `w`. */
function thanksWord(k: Kit, y: number, w: number, max: number) {
  const one = (a: number) => block(k, 0, 0, w, 'X', bold(k, a)).height;
  const a = largest(max, 6, (s) => block(k, 0, y, w, THANKS.thanks, bold(k, s)).height <= one(s));
  return block(k, 0, y, w, THANKS.thanks, bold(k, a));
}

/** The three figures over a hairline from (x, y) across `w`, each in display type over its caption. */
function figureRow(k: Kit, x: number, y: number, w: number, units: number) {
  const { u } = k;
  const gap = u * 4;
  const n = THANKS.figures.length;
  const cw = (w - gap * (n - 1)) / n;
  const els: Element[] = [hairline(k, x, y, w)];
  let end = y;
  THANKS.figures.forEach(([value, caption], i) => {
    const fx = x + i * (cw + gap);
    const f = figure(k, fx, y + u * 2.5, cw, value, units);
    const c = muted(
      balancedBlock(k, fx, below(k, f) + u * 0.5, cw, caption, type(k, units * 0.36)),
    );
    els.push(f, c);
    end = Math.max(end, below(k, c));
  });
  return { els, end };
}

/** One figure from (0, y) across `w` at `units`, a side column's: over a hairline the figure in display type and its
 *  caption beside it (quieter), level with it. */
function stackedFigure(k: Kit, i: number, y: number, w: number, units: number, bal: boolean) {
  const { u } = k;
  const [value, caption] = THANKS.figures[i]!;
  const fw = w * 0.46;
  const f = figure(k, 0, y + u * 1.8, fw, value, units);
  const c = muted(textAt(k, bal, fw + u * 3, 0, w - fw - u * 3, caption, type(k, units * 0.42)));
  // Level with the figure, but never above its top: a two-line caption centred on it rides up to the hairline.
  const cy = Math.max(f.y - k.box.y + (f.height - c.height) / 2, y + u * 2.6);
  return {
    els: [hairline(k, 0, y, w), f, { ...c, y: Math.round(k.box.y + cy) }] as Element[],
    end: Math.max(below(k, f), cy + c.height),
  };
}

/** With special thanks to, over the names two by three from (x, y) across `w`, each in bold over a hairline: a tall
 *  page's list. */
function nameList(k: Kit, x: number, y: number, w: number, units: number) {
  const { u } = k;
  const gap = u * 4;
  const cw = (w - gap) / 2;
  const els: Element[] = [kicker(k, x, y, w, THANKS.special)];
  let ry = y + u * 7;
  for (let r = 0; r < THANKS.names.length / 2; r += 1) {
    const row = [0, 1].map((c) => {
      const nx = x + c * (cw + gap);
      return [
        hairline(k, nx, ry, cw),
        block(k, nx, ry + u * 1.5, cw, THANKS.names[r * 2 + c]!, bold(k, units)),
      ];
    });
    els.push(...row.flat());
    ry = Math.max(...row.map(([, t]) => below(k, t as never))) + u * 2;
  }
  return { els, end: ry - u * 2 };
}

/** The sender at the foot from (x, end) across `w`: over a hairline their initials in a solid accent disc, their name
 *  in bold and role (quieter) beside it, its foot at `end`. */
function sender(k: Kit, x: number, end: number, w: number) {
  const { u } = k;
  const [initials, name, role] = THANKS.sender;
  const d = u * 9;
  const tx = x + d + u * 3;
  const nm = block(k, tx, 0, x + w - tx, name, bold(k, 3));
  const rl = block(k, tx, 0, x + w - tx, role, type(k, 2.4));
  // The disc and the words beside it share their middle, whichever is taller, the taller ending at `end`.
  const tall = Math.max(d, nm.height + rl.height);
  const y = end - tall;
  const ty = y + (tall - nm.height - rl.height) / 2;
  const dy = y + (tall - d) / 2;
  return {
    els: [
      hairline(k, x, y - u * 3, w),
      accentShape(k, 'circle', x, dy, d, d, {
        label: initials,
        textBold: true,
        textSize: labelPx(k, 3.2),
        strokeWidth: 'none',
      }),
      { ...nm, y: Math.round(k.box.y + ty) },
      muted({ ...rl, y: Math.round(k.box.y + ty + nm.height) }),
    ] as Element[],
    top: y - u * 3,
  };
}

/** Thank You: a header line, Thank you set huge and who it thanks, three figures of what it made possible, the names to
 *  thank two by three, and the sender at the foot; a square and a landscape page set the thanks, its line and the sender
 *  down the left and the figures and names down the right. */
export function thankYouPage(k: Kit): Element[] {
  const { width: W, height: H } = k.box;
  const { u } = k;
  const shape = shapeOf(k);
  const top = header(k, ...THANKS.header);
  const tall = shape === 'tall';
  const lw = tall ? W : sideWidth(k);
  const word = thanksWord(k, u * 11, lw, tall ? 20 : 13);
  const line = balancedBlock(
    k,
    0,
    below(k, word) + u * 2.5,
    lw * 0.94,
    THANKS.line,
    bold(k, tall ? 3.6 : 2.8),
  );
  const foot = sender(k, 0, H, lw);
  const minGap = u * 5;
  if (tall) {
    // The figures and names at one gap above, between and below them, spread over the room.
    const y0 = below(k, line);
    const lay = (gap: number) => {
      const figs = figureRow(k, 0, y0 + gap, W, 7.2);
      const names = nameList(k, 0, figs.end + gap, W, 3.2);
      return { els: [...figs.els, ...names.els], end: names.end + gap };
    };
    const gap = spread(foot.top - y0, lay(minGap).end - y0, 3, minGap);
    return [...top, word, line, ...lay(gap).els, ...foot.els];
  }
  // A square and a landscape page: the figures stacked under the line, spread to the sender; the names down the right.
  const figs = spreadRows(
    THANKS.figures.length,
    below(k, line) + u * 5,
    foot.top - u * 4,
    6,
    u * 1.5,
    (i, a, y, bal) => stackedFigure(k, i, y, lw, a, bal),
  );
  const rx = lw + u * 7;
  const rw = W - rx;
  const names = spreadRows(THANKS.names.length, u * 18, H, 3.6, u * 1.5, (i, a, y, bal) => {
    const t = textAt(k, bal, rx, y + u * 1.8, rw, THANKS.names[i]!, bold(k, a));
    return { els: [hairline(k, rx, y, rw), t], end: below(k, t) };
  });
  return [
    ...top,
    word,
    line,
    ...figs,
    kicker(k, rx, u * 11, rw, THANKS.special),
    ...names,
    ...foot.els,
  ];
}
