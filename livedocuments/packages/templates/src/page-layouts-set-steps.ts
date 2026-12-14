// The Steps infographic layouts built for Work Tracker 1745 (docs/specs/007-editor/pages-mode.md "Layouts", Steps):
// the page that shows how something is done (what happens after you apply, instructions to follow, a list to tick off,
// a loop, where people drop out, a choice by yes or no, a ladder of skill), each led by one thing. Pure builders on the
// page kit, the tall-page parts (page-layout-tall-kit.ts) and the Content set's stacking parts (each text's box as tall
// as its words), laid out in units of the page's short side, so a tall page, a square and a landscape page each get
// their own arrangement. The accent is on one thing only. This file holds the shared parts, Process and How-To;
// -steps-2.ts holds Checklist, Cycle and Funnel, -steps-3.ts Decision Flow, Levels and the catalogue entries.
import { textWordsWidth, type Element, type TextElement } from '@livedocuments/document';
import type { Kit } from './page-layout-kit';
import { accentNumber, labelPx, muted, tinted, uprightHairline } from './slide-layout-kit';
import { bold, facts, header, shapeOf, type } from './page-layout-tall-kit';
import { below, block, fitRows, intro, panel, stackedFacts } from './page-layouts-set-content';
import { accentPill } from './page-layouts-set-highlights';

/** Rows of a layout set at the largest type up to `units` (down to 70% of it) at which every row's words end above
 *  that row's end: `build` lays the rows at a type and returns each row's elements with where it ends. Rows of uneven
 *  height (a group's kicker between them) settle together, as `fitRows` does for even ones. */
export function settle(
  k: Kit,
  units: number,
  build: (units: number) => (readonly [Element[], number])[],
): Element[] {
  const floor = units * 0.7;
  for (let at = units; ; at = Math.max(floor, at * 0.94)) {
    const rows = build(at);
    const fits = rows.every(([els, end]) =>
      els.every((el) => el.type !== 'text' || below(k, el) <= end - k.u * 0.6 + 1),
    );
    if (fits || at <= floor) return rows.flatMap(([els]) => els);
  }
}

/** A step's numbered disc `d` across: tinted (the Soft preset), or solid in the accent for the one that matters. */
export function stepDisc(k: Kit, x: number, y: number, d: number, n: string, accent = false) {
  if (accent) return accentNumber(k, x, y, d, n);
  return tinted(k, 'circle', x, y, d, d, {
    label: n,
    textBold: true,
    textSize: labelPx(k, d / k.u / 2.2),
  });
}

/** The title over two lines and a quiet lead, for the page's shape: across a tall page or a square (a step smaller, the
 *  lead dropped unless `squareLead`), or down a landscape page's left column `colW` wide. Returns them and where they
 *  end. */
export function opening(
  k: Kit,
  title: string,
  lead: string,
  colW = k.box.width * 0.34,
  squareLead = true,
) {
  const { width: W, height: H } = k.box;
  const { u } = k;
  const shape = shapeOf(k);
  // The title's and lead's boxes hold two lines at least, so a longer title or lead written in keeps its type.
  if (shape === 'wide') return intro(k, 0, u * 12, colW, title, 6.6, lead, 3.1, colW * 0.88, 2);
  if (shape === 'square') {
    if (squareLead) return intro(k, 0, u * 11, W, title, 6, lead, 3, W * 0.88, 2);
    // The lead gives way: the title alone, as tall as its words.
    const t = block(k, 0, u * 11, W, title, { ...bold(k, 6), textAlignY: 'bottom' }, 2);
    return { els: [t] as Element[], bottom: below(k, t) };
  }
  const roomy = H / u >= 140;
  return intro(k, 0, u * 10, W, title, roomy ? 8 : 7.2, lead, 3.2, W * 0.88, 2);
}

// ---------- Process: what happens, in order, and how long each part takes.

export const PROCESS = {
  header: ['Hartley Council · Planning', 'Householder applications'] as const,
  title: 'Planning, step by step',
  lead: 'What happens after you apply to extend or alter your home, and how long each part takes.',
  steps: [
    ['Apply online', 'Send your plans, photos and the £258 fee.', 'Day 1'],
    ['We check it', 'Missing papers cause most delays.', '5 days'],
    ['Neighbours comment', 'A notice goes up, and letters next door.', '21 days'],
    ['An officer decides', 'Most homes are decided by an officer.', 'Weeks 4 to 8'],
    ['You hear from us', 'By email, with any conditions to meet.', 'By week 8'],
  ] as const,
  facts: [
    ['Fee', '£258'],
    ['Decided in', '8 weeks'],
    ['Ask a planner', '0300 123 4567'],
  ] as const,
};

/** The steps down an upright rail from `y` to `end`: each a numbered disc on the rail (the last, where it ends, in the
 *  accent), its name in bold, a quiet line on it and how long it takes in bold, set right. */
function processRail(
  k: Kit,
  x: number,
  y: number,
  w: number,
  end: number,
  units: number,
  withLine = true,
): Element[] {
  const { u } = k;
  const n = PROCESS.steps.length;
  const rowH = (end - y) / n;
  const d = Math.min(u * units * 2.3, rowH * 0.62);
  const tx = x + d + u * 4.5;
  // The times' column as wide as the widest, on one line.
  const timeW = Math.min(
    w * 0.36,
    Math.max(
      ...PROCESS.steps.map(([, , t]) =>
        textWordsWidth({ ...k.text(0, 0, w, 10, t, bold(k, units)) }),
      ),
    ) +
      u * 2,
  );
  const tw = x + w - tx - timeW - u * 3;
  return [
    // Behind the discs, from the first's middle to the last's.
    uprightHairline(k, x + d / 2, y + d / 2, (n - 1) * rowH),
    ...PROCESS.steps.map(([, ,], i) => stepDisc(k, x, y + i * rowH, d, String(i + 1), i === n - 1)),
    ...settle(k, units, (s) => {
      // Room for two lines, so a longer name written in keeps the others' type: the box reaches a line above the
      // disc's middle and sets its words at its foot, so a one-line name sits level with the disc and its line follows
      // straight under it. Each row's words end above the next row's name box.
      const lineH =
        block(k, 0, 0, tw, 'x', bold(k, s), 2).height - block(k, 0, 0, tw, 'x', bold(k, s)).height;
      // Where row i's name's first line sits (level with its disc's middle), and its box's top.
      const firstLine = (i: number) => y + i * rowH + Math.max(0, (d - u * s * 1.25) / 2);
      return PROCESS.steps.map(([name, line, time], i) => {
        const ty = firstLine(i);
        const t = block(k, tx, ty - lineH, tw, name, { ...bold(k, s), textAlignY: 'bottom' }, 2);
        const els = [
          t,
          // The time at the foot of a box as tall as the name's, so the two stay level.
          block(
            k,
            x + w - timeW,
            ty - lineH,
            timeW,
            time,
            { ...bold(k, s), textAlignX: 'right', textAlignY: 'bottom' },
            2,
          ),
          ...(withLine
            ? [muted(block(k, tx, below(k, t) + u * 0.5, x + w - tx, line, type(k, s * 0.8)))]
            : []),
        ];
        return [els, i < n - 1 ? firstLine(i + 1) - lineH : end] as const;
      });
    }),
  ];
}

/** Process: a header line, the title and a lead, five steps down a rail with how long each takes, the last in the
 *  accent, and three facts. */
export function processPage(k: Kit): Element[] {
  const { width: W, height: H } = k.box;
  const { u } = k;
  const shape = shapeOf(k);
  const top = header(k, ...PROCESS.header);
  const head = opening(k, PROCESS.title, PROCESS.lead);
  if (shape === 'wide') {
    // The title, lead and facts down the left; the rail down the right.
    const colW = W * 0.34;
    const rx = W * 0.4;
    return [
      ...top,
      ...head.els,
      ...stackedFacts(k, 0, head.bottom + u * 8, colW, PROCESS.facts, H),
      ...processRail(k, rx, u * 13, W - rx, H, 3.4),
    ];
  }
  const square = shape === 'square';
  const roomy = H / u >= 140;
  return [
    ...top,
    ...head.els,
    // A square's facts give way, so the steps keep their room.
    ...processRail(
      k,
      0,
      head.bottom + u * (square ? 6 : 9),
      W,
      H - u * (square ? 0 : 16),
      square ? 3.4 : roomy ? 3.6 : 3.4,
    ),
    ...(square ? [] : facts(k, 0, H - u * 10, W, PROCESS.facts)),
  ];
}

// ---------- How-To: instructions to follow with your hands.

export const HOW_TO = {
  header: ['Northside Coffee · Brew at home', 'Recipe card'] as const,
  title: 'Cold brew made easy',
  lead: 'Made the night before, smooth and strong.',
  facts: [
    ['Time', '12 hours'],
    ['Makes', '1 litre'],
    ['Skill', 'Easy'],
  ] as const,
  steps: [
    ['Grind', 'Use 100 g.'],
    ['Combine', 'Add 1 litre.'],
    ['Steep', '12 hours.'],
    ['Strain', 'Filter it.'],
    ['Dilute', 'Half water.'],
    ['Serve', 'Over ice.'],
  ] as const,
  tipTag: 'Tip',
  tip: 'Grind coarse.',
};

// A step's photo frame: never wider than this many times its height, nor taller than its width over the other, so a
// normal photo (3:2, 4:3) fills it without much cropped.
const PHOTO_WIDEST = 1.7;
const PHOTO_TALLEST = 1.2;

/** The steps in a grid `cols` across from `y` to `end`: each a photo frame with nothing set over it, the number in
 *  bold in the quieter ink beside the step's name in bold, and a quiet line. */
function photoSteps(
  k: Kit,
  x: number,
  y: number,
  w: number,
  end: number,
  cols: number,
  units: number,
): Element[] {
  const { u } = k;
  const n = HOW_TO.steps.length;
  const rows = Math.ceil(n / cols);
  const gap = u * 4;
  const rowGap = u * 5;
  const cw = (w - gap * (cols - 1)) / cols;
  const cellH = (end - y - rowGap * (rows - 1)) / rows;
  // The words take what the type needs (a name and a line of up to three lines); the photo the rest, within its shape.
  const textH = u * units * 1.25 * 4 + u * 3;
  // Where the cell is too short for a frame its full width (a short wide page), the frame narrows to keep its shape.
  const photoH = Math.max(u * 4, Math.min(cw / PHOTO_TALLEST, cellH - textH));
  const photoW = Math.min(cw, photoH * PHOTO_WIDEST);
  const numW = u * units * 1.25;
  return [
    ...HOW_TO.steps.map((_, i) =>
      k.image(
        x + (i % cols) * (cw + gap),
        y + Math.floor(i / cols) * (cellH + rowGap),
        photoW,
        photoH,
      ),
    ),
    ...fitRows(k, y, cellH + rowGap, units, (s) =>
      Array.from({ length: rows }, (_, r) => {
        const row = HOW_TO.steps.slice(r * cols, r * cols + cols);
        const ty = y + r * (cellH + rowGap) + photoH + u * 2.5;
        const names = row.map(([name], c) =>
          block(k, x + c * (cw + gap) + numW, ty, cw - numW, name, bold(k, s)),
        );
        // The lines start together under the row's tallest name, so a name that wraps doesn't drop its line alone.
        const lineY = Math.max(...names.map((t) => below(k, t))) + u * 0.5;
        return row.flatMap(([, line], c) => {
          const i = r * cols + c;
          const cx = x + c * (cw + gap);
          const t = names[c]!;
          return [
            muted(k.text(cx, ty, numW, t.height, String(i + 1), bold(k, s))),
            t,
            // Two lines at least, so a longer line written in keeps its type.
            muted(block(k, cx, lineY, cw, line, type(k, s * 0.82), 2)),
          ];
        });
      }),
    ),
  ];
}

/** The tip on a soft panel at `y`: an accent Tip pill and the tip in bold beside it. Returns them and its height. */
function tipPanel(k: Kit, x: number, y: number, w: number, units: number, stacked = false) {
  const { u } = k;
  const pad = u * 3.5;
  const pill = accentPill(k, x + pad, y + pad, HOW_TO.tipTag);
  const tx = stacked ? x + pad : x + pad + pill.width + u * 3;
  const ty = stacked ? y + pad + pill.height + u * 2 : y + pad;
  const tip: TextElement = block(k, tx, ty, x + w - pad - tx, HOW_TO.tip, bold(k, units));
  const h = Math.max(pill.y + pill.height - k.box.y, below(k, tip)) - y + pad;
  return { els: [panel(k, x, y, w, h), pill, tip] as Element[], h };
}

/** How-To: a header line, the title and a lead, what it takes as three facts, six photo steps and a tip in the accent. */
export function howToPage(k: Kit): Element[] {
  const { width: W, height: H } = k.box;
  const { u } = k;
  const shape = shapeOf(k);
  const top = header(k, ...HOW_TO.header);
  if (shape !== 'tall') {
    // The title, lead and tip down the left; what it takes and the steps three by two down the right.
    const colW = W * 0.3;
    const rx = W * 0.36;
    const rw = W - rx;
    const head = intro(k, 0, u * 12, colW, HOW_TO.title, 6.6, HOW_TO.lead, 3.2, colW * 0.88, 2);
    const tip = tipPanel(k, 0, 0, colW, shape === 'square' ? 2.8 : 3, true);
    const factsY = u * 16;
    return [
      ...top,
      ...head.els,
      ...tipPanel(k, 0, H - tip.h, colW, shape === 'square' ? 2.8 : 3, true).els,
      ...facts(k, rx, factsY, rw, HOW_TO.facts, 3),
      ...photoSteps(k, rx, factsY + u * 15, rw, H, 3, 3.2),
    ];
  }
  const roomy = H / u >= 140;
  const head = opening(k, HOW_TO.title, HOW_TO.lead);
  const factsY = head.bottom + u * 8;
  const tip = tipPanel(k, 0, 0, W, 3.2);
  const tipY = H - tip.h;
  return [
    ...top,
    ...head.els,
    ...facts(k, 0, factsY, W, HOW_TO.facts),
    ...photoSteps(k, 0, factsY + u * 15, W, tipY - u * 6, 3, roomy ? 3.2 : 3),
    ...tipPanel(k, 0, tipY, W, 3.2).els,
  ];
}
