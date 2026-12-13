// The last Steps infographic layouts (Work Tracker 1745): a choice made by yes or no, and a ladder of growing skill;
// and the catalogue entries for all seven (and the Time category's Project Plan, which sits in this set).
import { createPinnedArrow, type Element, type ShapeElement } from '@livedocuments/document';
import { kit, type Kit, type LayoutBox } from './page-layout-kit';
import type { PageLayout } from './page-layouts';
import {
  accentShape,
  HAIRLINE_FILL,
  labelPx,
  muted,
  onAccent,
  onAccentQuiet,
  outlined,
  tinted,
} from './slide-layout-kit';
import { bold, facts, header, shapeOf, type } from './page-layout-tall-kit';
import { below, block, panel, stackedFacts } from './page-layouts-set-content';
import { accentPill, largest } from './page-layouts-set-highlights';
import { howToPage, opening, processPage, settle } from './page-layouts-set-steps';
import { checklistPage, cyclePage, funnelPage } from './page-layouts-set-steps-2';
import { projectPlan } from './page-layouts-project-plan';

export type StepsSetLayoutId =
  | 'process'
  | 'how-to'
  | 'checklist'
  | 'cycle'
  | 'funnel'
  | 'decision-flow'
  | 'staircase'
  | 'project-plan';

// ---------- Decision Flow: yes or no questions that lead to the right answer.

export const FLOW = {
  header: ['Hartley Council · Recycling', 'Kitchen guide'] as const,
  title: 'Which bin?',
  lead: 'Three questions, and no more guessing.',
  questions: [
    ['Is it clean and dry?', 'Rinse it first, or it goes in the black bin.'],
    [
      'Is it paper, card, a can, glass or a plastic bottle?',
      'Black bin, or look it up in the A to Z.',
    ],
    ['Does it fit in the bin with the lid shut?', 'Flatten it, or try the tip.'],
  ] as const,
  answer: ['Blue bin', 'Out by 7am every other Tuesday.'] as const,
  facts: [
    ['Not sure?', 'hartley.gov.uk/az'],
    ['Collections', 'Fortnightly'],
    ['Missed bin', '0300 123 4567'],
  ] as const,
};

/** An arrow pinned from one card's side to another's, labelled Yes or No, in the hairline's slate so it reads on a
 *  light page and a dark one. */
function path(
  k: Kit,
  from: ShapeElement,
  a: 'e' | 's',
  to: ShapeElement,
  b: 'w' | 'n',
  label: string,
): Element {
  return {
    ...createPinnedArrow(from.id, a, to.id, b),
    strokeColor: HAIRLINE_FILL,
    label,
    textBold: true,
    textSize: labelPx(k, 2.4),
  };
}

type Card = { box: ShapeElement; els: Element[]; h: number };

/** A question on an outlined card at (x, y): its number and the question in bold, the card as tall as its words or
 *  `lines` lines, whichever is more. */
function questionCard(
  k: Kit,
  i: number,
  x: number,
  y: number,
  w: number,
  s: number,
  lines: number,
): Card {
  const pad = k.u * 3;
  const q = block(
    k,
    x + pad,
    y + pad,
    w - pad * 2,
    `${i + 1}. ${FLOW.questions[i]![0]}`,
    { ...bold(k, s), textAlignY: 'middle' },
    // Room for `lines` lines, so a longer question written in keeps close to its type, set in the card's middle.
    lines,
  );
  const h = below(k, q) - y + pad;
  const box = outlined(k, 'square', x, y, w, h, { borderRadius: 'md', strokeWidth: 'medium' });
  return { box, els: [box, q], h };
}

/** An outcome on a soft panel at (x, y), as tall as its words. */
function outcomeCard(k: Kit, i: number, x: number, y: number, w: number, s: number): Card {
  const pad = k.u * 3;
  const t = block(k, x + pad, y + pad, w - pad * 2, FLOW.questions[i]![1], type(k, s));
  const h = below(k, t) - y + pad;
  const box = panel(k, x, y, w, h) as ShapeElement;
  return { box, els: [box, t], h };
}

/** The answer on a card in the accent: its name in bold and a line, in near white, with room for the line to take
 *  `lines` lines (a line fewer than a question's, as its name takes one). */
function answerCard(k: Kit, x: number, y: number, w: number, s: number, lines: number): Card {
  const pad = k.u * 3.5;
  const t = onAccent(block(k, x + pad, y + pad, w - pad * 2, FLOW.answer[0], bold(k, s * 1.3)));
  const l = onAccentQuiet(
    block(k, x + pad, below(k, t) + k.u, w - pad * 2, FLOW.answer[1], type(k, s * 0.85), lines),
  );
  const h = below(k, l) - y + pad;
  const box = accentShape(k, 'square', x, y, w, h, { borderRadius: 'md', strokeWidth: 'none' });
  return { box, els: [box, t, l], h };
}

/** The flow down the page from `y` to `end`: the questions down the left joined by Yes, each No to its outcome on
 *  the right, level with it, and the answer at the foot of the questions. */
function flowDown(
  k: Kit,
  x: number,
  y: number,
  w: number,
  end: number,
  units: number,
  lines = 3,
): Element[] {
  const { u } = k;
  const qw = w * 0.64;
  const ox = x + w * 0.72;
  const ow = x + w - ox;
  const minGap = u * 9;
  const lay = (s: number) => {
    const qs = FLOW.questions.map((_, i) => questionCard(k, i, x, 0, qw, s, lines));
    const os = FLOW.questions.map((_, i) => outcomeCard(k, i, ox, 0, ow, s * 0.85));
    const ans = answerCard(k, x, 0, qw, s, lines - 1);
    const rowH = qs.map((q, i) => Math.max(q.h, os[i]!.h));
    const used = rowH.reduce((a, b) => a + b, 0) + ans.h;
    return { qs, os, ans, rowH, used };
  };
  const s = largest(units, units * 0.7, (at) => lay(at).used + minGap * 3 <= end - y);
  const { qs, os, rowH, used } = lay(s);
  const gap = Math.min(u * 18, (end - y - used) / 3);
  const els: Element[] = [];
  const boxes: ShapeElement[] = [];
  let ry = y;
  FLOW.questions.forEach((_, i) => {
    const q = questionCard(k, i, x, ry + (rowH[i]! - qs[i]!.h) / 2, qw, s, lines);
    const placed = outcomeCard(k, i, ox, ry + (rowH[i]! - os[i]!.h) / 2, ow, s * 0.85);
    els.push(...q.els, ...placed.els, path(k, q.box, 'e', placed.box, 'w', 'No'));
    boxes.push(q.box);
    ry += rowH[i]! + gap;
  });
  const ans = answerCard(k, x, ry, qw, s, lines - 1);
  els.push(...ans.els);
  boxes.push(ans.box);
  for (let i = 1; i < boxes.length; i += 1)
    els.push(path(k, boxes[i - 1]!, 's', boxes[i]!, 'n', 'Yes'));
  return els;
}

/** Decision Flow: a header line, the title and a lead, three questions joined by Yes, each No to its own outcome, the
 *  answer in the accent, and three facts. */
export function decisionFlowPage(k: Kit): Element[] {
  const { width: W, height: H } = k.box;
  const { u } = k;
  const shape = shapeOf(k);
  const top = header(k, ...FLOW.header);
  // A square's lead and facts give way, so the questions keep their type.
  const head = opening(k, FLOW.title, FLOW.lead, undefined, false);
  if (shape === 'wide') {
    // The title, lead and facts down the left; the flow down the right.
    const rx = W * 0.4;
    return [
      ...top,
      ...head.els,
      ...stackedFacts(k, 0, head.bottom + u * 8, W * 0.34, FLOW.facts, H),
      ...flowDown(k, rx, u * 13, W - rx, H, 3.8),
    ];
  }
  const square = shape === 'square';
  const roomy = H / u >= 140;
  return [
    ...top,
    ...head.els,
    ...flowDown(
      k,
      0,
      head.bottom + u * 7,
      W,
      H - u * (square ? 0 : 17),
      square ? 4 : roomy ? 4.6 : 4.4,
      // A square's short page keeps two lines a card, so the Yes arrows keep their room.
      square ? 2 : 3,
    ),
    ...(square ? [] : facts(k, 0, H - u * 10, W, FLOW.facts)),
  ];
}

// ---------- Levels: a ladder of growing skill.

export const LEVELS = {
  header: ['Hartley College · Digital skills', 'Staff guide 2027'] as const,
  title: 'Skill levels',
  lead: 'Find your level, then aim for the next one.',
  levels: [
    ['Getting started', 'Email, files and the intranet.'],
    ['Confident', 'Shares, edits and books online.'],
    ['Capable', 'Builds a form or a web page.'],
    ['Expert', 'Automates the dull parts.'],
    ['Leader', 'Teaches others the tools.'],
  ] as const,
  // The level to aim for (its place in the list) and the pill that marks it.
  goal: 2,
  goalTag: 'Our goal for 2027',
  facts: [
    ['Most staff today', 'Level 2'],
    ['Free course', 'Every term'],
    ['Ask', 'Digital team'],
  ] as const,
};

/** The treads from `y` to `end`, the first level at the foot across (x, w) and each above it shorter and further
 *  right, so they climb: each tinted, its number set large in the quieter ink, its name in bold and a quiet line, the
 *  goal marked by an accent pill. */
function treads(k: Kit, x: number, y: number, w: number, end: number, units: number): Element[] {
  const { u } = k;
  const n = LEVELS.levels.length;
  const gap = u * 2;
  const rowH = (end - y) / n;
  const step = w * 0.09;
  const pad = Math.min(u * 3.5, rowH * 0.16);
  // Row j from the top is level n - j: the highest first.
  const geo = (j: number) => {
    const i = n - 1 - j;
    return { i, tx: x + i * step, tw: w - i * step, ty: y + j * rowH };
  };
  const shapes = Array.from({ length: n }, (_, j) => {
    const { tx, tw, ty } = geo(j);
    return tinted(k, 'square', tx, ty, tw, rowH - gap, { borderRadius: 'md' });
  });
  return [
    ...shapes,
    ...settle(k, units, (s) =>
      Array.from({ length: n }, (_, j) => {
        const { i, tx, tw, ty } = geo(j);
        const [name, line] = LEVELS.levels[i]!;
        const numW = u * s * 2.6;
        const nx = tx + pad + numW;
        const right = tx + tw - pad;
        const pill = i === LEVELS.goal ? accentPill(k, 0, 0, LEVELS.goalTag, 2.4) : undefined;
        const tw2 = right - nx - (pill ? pill.width + u * 3 : 0);
        const t = block(k, nx, ty + pad, tw2, name, bold(k, s));
        const l = muted(block(k, nx, below(k, t) + u * 0.5, tw2, line, type(k, s * 0.8)));
        // The number set large, level with the middle of its tread.
        const numH = u * s * 1.8 * 1.3;
        const num = muted(
          k.text(
            tx + pad,
            ty + (rowH - gap - numH) / 2,
            numW,
            numH,
            String(i + 1),
            bold(k, s * 1.8),
          ),
        );
        const els: Element[] = [num, t, l];
        if (pill) {
          els.push({
            ...pill,
            x: Math.round(k.box.x + right - pill.width),
            y: Math.round(k.box.y + ty + pad),
          });
        }
        return [els, ty + rowH - gap - pad * 0.5] as const;
      }),
    ),
  ];
}

/** Levels: a header line, the title and a lead, five treads climbing up and to the right, the goal marked in the
 *  accent, and three facts. */
export function levelsPage(k: Kit): Element[] {
  const { width: W, height: H } = k.box;
  const { u } = k;
  const shape = shapeOf(k);
  const top = header(k, ...LEVELS.header);
  // A square's lead gives way, so the treads keep their room.
  const head = opening(k, LEVELS.title, LEVELS.lead, undefined, false);
  if (shape === 'wide') {
    const rx = W * 0.38;
    return [
      ...top,
      ...head.els,
      ...stackedFacts(k, 0, head.bottom + u * 8, W * 0.32, LEVELS.facts, H),
      ...treads(k, rx, u * 12, W - rx, H, 3.6),
    ];
  }
  const square = shape === 'square';
  const roomy = H / u >= 140;
  return [
    ...top,
    ...head.els,
    ...treads(k, 0, head.bottom + u * 7, W, H - u * 16, square ? 3.6 : roomy ? 3.8 : 3.6),
    ...facts(k, 0, H - u * 10, W, LEVELS.facts),
  ];
}

// The Steps infographic layouts. Process, How-To, Checklist, Cycle, Funnel, Decision Flow and Levels (`staircase`)
// keep their ids, rebuilt; each says what it is, when to reach for it, when not to and what to fill in.
export const STEPS_SET_LAYOUTS: readonly PageLayout[] = [
  {
    id: 'process',
    category: 'steps',
    label: 'Process',
    description: 'Five steps down a rail, how long each takes, the outcome in the accent',
    whenToUse:
      'Steps in a set order, each with a time. Not a loop (Cycle). Fill title, lead, 5 steps, times.',
    build: (b: LayoutBox) => processPage(kit(b)),
  },
  {
    id: 'how-to',
    category: 'steps',
    label: 'How-To',
    description: 'What it takes, six photo steps and one tip',
    whenToUse:
      'Instructions done by hand. Not a process (Process). Fill title, lead, 3 facts, 6 steps, a tip.',
    build: (b: LayoutBox) => howToPage(kit(b)),
  },
  {
    id: 'checklist',
    category: 'steps',
    label: 'Checklist',
    description: 'Nine items to tick in three groups by when, the most forgotten marked',
    whenToUse:
      'A list to print and tick, by when. Not tips (Top Tips). Fill title, lead, 3 groups of 3 items.',
    build: (b: LayoutBox) => checklistPage(kit(b)),
  },
  {
    id: 'cycle',
    category: 'steps',
    label: 'Cycle',
    description: 'Four stages round a ring, one turn’s length in its middle',
    whenToUse:
      'Stages that repeat. Not steps with an end (Process). Fill title, lead, length, 4 stages, facts.',
    build: (b: LayoutBox) => cyclePage(kit(b)),
  },
  {
    id: 'funnel',
    category: 'steps',
    label: 'Funnel',
    description: 'Four narrowing bands, the share that goes on and the biggest drop',
    whenToUse:
      'Counts falling stage by stage. Not a trend (Data). Fill title, lead, 4 stages, counts, shares.',
    build: (b: LayoutBox) => funnelPage(kit(b)),
  },
  {
    id: 'decision-flow',
    category: 'steps',
    label: 'Decision Flow',
    description: 'Three yes or no questions, each No to its outcome, the answer in the accent',
    whenToUse:
      'A choice by yes or no. Not options side by side (Detail). Fill title, 3 questions, outcomes.',
    build: (b: LayoutBox) => decisionFlowPage(kit(b)),
  },
  {
    id: 'staircase',
    category: 'steps',
    label: 'Levels',
    description: 'Five levels climbing like stairs, the one to aim for marked',
    whenToUse:
      'Levels of skill or maturity. Not steps in order (Process). Fill title, lead, 5 levels, the goal.',
    build: (b: LayoutBox) => levelsPage(kit(b)),
  },
  {
    id: 'project-plan',
    category: 'time',
    label: 'Project Plan',
    description: 'Workstreams as bars across six weeks, a launch milestone and today',
    whenToUse:
      'Workstreams as bars across six weeks with a launch milestone; use for a dated schedule.',
    build: (b: LayoutBox) => projectPlan(kit(b)),
  },
];
