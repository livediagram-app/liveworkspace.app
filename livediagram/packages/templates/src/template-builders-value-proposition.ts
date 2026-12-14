// The Value Proposition Canvas template (docs/specs/008-canvas/canvas-and-palette.md "Templates"): Osterwalder's
// fit between what FreshBox (the Business Model Canvas's meal-kit business) offers and what one of its segments,
// busy professionals cooking for two, needs.
//
// On the left the Value Map: a square of three sections (Products & Services the left half, Gain Creators top right,
// Pain Relievers bottom right). On the right the Customer Profile: a circle split by two chords into Gains (top
// left), Pains (bottom left) and Customer Jobs (the right third). Each section has its glyph, name and prompt, and
// sticky notes in its own hue; the profile's are ranked most important first. A dashed fit line runs from a reliever
// and a creator to the pain or gain it answers, the rest left for the team to join up. A row under the canvas runs it
// as a session: a timer, a dot vote and a fit rating (so it opens in Workshop, templates-by-mode.md); how it runs is
// the template's note.
//
// Layers: "Canvas" holds the square, circle, chords, section headings and tool labels; "Notes" the stickies, fit
// lines, ranks, the title and the session tools.
//
// Pure: takes a centre (cx, cy), returns a fresh Element[].

import {
  createArrow,
  createPinnedArrow,
  createShape,
  createSticky,
  createText,
  type Element,
  type StickyElement,
} from '@livediagram/document';
import { techHeader, TECH_HEADER_H } from './template-builders-technical-kit';
import { CONTENT, INK, PAPER, SCAFFOLD } from './template-report-kit';

const TITLE = 'FreshBox meal kits · Value Proposition Canvas';
const CAPTION =
  'Profile the customer on the right first, then map what you offer on the left. A fit line joins each pain reliever and gain creator to what it answers.';
const SEGMENT = 'Customer Profile: busy professionals';

const SIDE = 640; // the square's side and the circle's diameter
const MID_GAP = 120;
const TOP = 48; // the two titles over the shapes
const NOTE_W = 150;
const NOTE_H = 80;
// The session row under the canvas: a label over each tool.
const TOOLS_GAP = 28;
const TOOL_W = 300;
const TOOL_LABEL_H = 28;
const TOOLS_H = TOOL_LABEL_H + 4 + 64;

const HUE = {
  products: { note: '#c7d2fe', deep: '#3730a3', tint: '#eef2ff' },
  gains: { note: '#bbf7d0', deep: '#166534', tint: '#f0fdf4' },
  pains: { note: '#fecdd3', deep: '#9f1239', tint: '#fff1f2' },
  jobs: { note: '#fde68a', deep: '#92400e', tint: '#fffbeb' },
} as const;

const PRODUCTS = [
  'Weekly box: 3 dinners for two, £39',
  'App with one-tap swaps',
  'Chef chat, 7 days a week',
];
const RELIEVERS = ['A menu chosen for you each week', 'Portioned to the gram: nothing goes off'];
const CREATORS = ['20-minute recipes, one pan', 'Cost and calories shown per portion'];
const JOBS = [
  'Get a healthy dinner on the table on a weeknight',
  'Skip the weekly supermarket run',
];
// Ranked most important first, side by side, so the first sits nearest the Value Map.
const PAINS = ['No time to plan meals', 'Food goes off in the fridge'];
const GAINS = ['On the table in under 30 minutes', 'Less waste, less spend'];
// The fit drawn in so far: [reliever, pain] and [creator, gain], by index, each to the note nearest the Value Map so
// no line crosses another note. The second reliever and creator are left for the team to join up.
const RELIEVES: readonly (readonly [number, number])[] = [[0, 0]];
const CREATES: readonly (readonly [number, number])[] = [[0, 0]];

export function buildValuePropositionCanvas(cx: number, cy: number): Element[] {
  const width = SIDE + MID_GAP + SIDE;
  const height = TECH_HEADER_H + 20 + TOP + SIDE + TOOLS_GAP + TOOLS_H;
  const x0 = cx - width / 2;
  const y0 = cy - height / 2;
  const top = y0 + TECH_HEADER_H + 20;
  const sqX = x0;
  const shapesY = top + TOP;
  const ciX = sqX + SIDE + MID_GAP;

  const out: Element[] = [
    ...techHeader(x0, y0, width, TITLE, CAPTION, {
      title: CONTENT.layerId,
      caption: SCAFFOLD.layerId,
    }),
    title(sqX, top, 'Value Map'),
    title(ciX, top, SEGMENT),
  ];
  const vm = valueMap(sqX, shapesY);
  const cp = profile(ciX, shapesY);
  out.push(...vm.elements, ...cp.elements);
  for (const [r, p] of RELIEVES) out.push(fit(vm.relievers[r]!, cp.pains[p]!, HUE.pains.deep));
  for (const [c, g] of CREATES) out.push(fit(vm.creators[c]!, cp.gains[g]!, HUE.gains.deep));
  out.push(...tools(x0, shapesY + SIDE + TOOLS_GAP));
  return out;
}

function title(x: number, y: number, label: string): Element {
  return {
    ...createText(x, y),
    width: SIDE,
    height: 40,
    label,
    textSize: 'md',
    textBold: true,
    ...SCAFFOLD,
  };
}

// A section's heading: glyph, bold name and its prompt under it, inked for the section's own paper.
function heading(
  x: number,
  y: number,
  w: number,
  iconId: string,
  name: string,
  prompt: string,
  deep: string,
): Element[] {
  return [
    {
      ...createShape('icon', x, y + 2),
      width: 26,
      height: 26,
      iconId,
      strokeColor: deep,
      ...SCAFFOLD,
    },
    {
      ...createText(x + 34, y),
      width: w - 34,
      height: 30,
      label: name,
      textSize: 'md',
      textBold: true,
      textColor: deep,
      textAlignX: 'left',
      ...SCAFFOLD,
    },
    {
      ...createText(x, y + 30),
      width: w,
      height: 24,
      label: prompt,
      textSize: 'sm',
      textColor: '#475569',
      textAlignX: 'left',
      ...SCAFFOLD,
    },
  ];
}

function note(
  x: number,
  y: number,
  text: string,
  fill: string,
  w = NOTE_W,
  h = NOTE_H,
): StickyElement {
  return {
    ...createSticky(Math.round(x), Math.round(y)),
    width: w,
    height: h,
    label: text,
    textSize: 'sm',
    fillColor: fill,
    textColor: INK,
    ...CONTENT,
  };
}

// The square: Products & Services the left half; Gain Creators over Pain Relievers on the right.
function valueMap(x: number, y: number) {
  const half = SIDE / 2;
  const section = (sx: number, sy: number, w: number, h: number, tint: string) => ({
    ...createShape('square', sx, sy),
    width: w,
    height: h,
    label: '',
    fillColor: tint,
    // Slate rather than ink, so the square's edge shows on a dark canvas too.
    strokeColor: '#475569',
    strokeWidth: 'thick' as const,
    themeLockFill: true,
    ...SCAFFOLD,
  });
  const elements: Element[] = [
    section(x, y, half, SIDE, HUE.products.tint),
    section(x + half, y, half, half, HUE.gains.tint),
    section(x + half, y + half, half, half, HUE.pains.tint),
    ...heading(
      x + 20,
      y + 20,
      half - 40,
      'package',
      'Products & Services',
      'What do we offer them?',
      HUE.products.deep,
    ),
    ...heading(
      x + half + 20,
      y + 20,
      half - 40,
      'trending-up',
      'Gain Creators',
      'How do we create gains?',
      HUE.gains.deep,
    ),
    ...heading(
      x + half + 20,
      y + half + 20,
      half - 40,
      'shield',
      'Pain Relievers',
      'How do we ease pains?',
      HUE.pains.deep,
    ),
  ];
  const products = PRODUCTS.map((t, i) =>
    note(x + (half - 240) / 2, y + 100 + i * (NOTE_H + 16), t, HUE.products.note, 240),
  );
  // Stacked under each right-hand heading.
  const at = (i: number, top: number) => ({ x: x + half + 20, y: top + 92 + i * (70 + 12) });
  const creators = CREATORS.map((t, i) => {
    const p = at(i, y);
    return note(p.x, p.y, t, HUE.gains.note, half - 40, 70);
  });
  const relievers = RELIEVERS.map((t, i) => {
    const p = at(i, y + half);
    return note(p.x, p.y, t, HUE.pains.note, half - 40, 70);
  });
  elements.push(...products, ...creators, ...relievers);
  return { elements, creators, relievers };
}

// The circle: two chords make Gains (top left), Pains (bottom left) and Customer Jobs (the right third).
function profile(x: number, y: number) {
  const r = SIDE / 2;
  const chordX = x + 400; // the jobs' chord, 80 right of centre
  const half = Math.sqrt(r * r - (chordX - x - r) ** 2);
  const elements: Element[] = [
    {
      ...createShape('circle', x, y),
      width: SIDE,
      height: SIDE,
      label: '',
      fillColor: PAPER,
      strokeColor: '#475569',
      strokeWidth: 'thick',
      themeLockFill: true,
      ...SCAFFOLD,
    },
    {
      ...createArrow(chordX, y + r - half, chordX, y + r + half),
      arrowEnds: 'none',
      strokeColor: '#475569',
      strokeWidth: 3,
      ...SCAFFOLD,
    },
    {
      ...createArrow(x, y + r, chordX, y + r),
      arrowEnds: 'none',
      strokeColor: '#475569',
      strokeWidth: 3,
      ...SCAFFOLD,
    },
    ...heading(
      x + 130,
      y + r - 196,
      250,
      'star',
      'Gains',
      'What would delight them?',
      HUE.gains.deep,
    ),
    ...heading(
      x + 130,
      y + r + 124,
      250,
      'alert-triangle',
      'Pains',
      'What annoys or worries them?',
      HUE.pains.deep,
    ),
    ...heading(
      chordX + 16,
      y + r - 160,
      180,
      'target',
      'Jobs',
      'What they need done',
      HUE.jobs.deep,
    ),
  ];
  // Gains and Pains side by side either side of the horizontal chord; the Jobs stacked in the right third.
  const across = (i: number, top: number) => ({ x: x + 72 + i * (NOTE_W + 12), y: top });
  const gains = GAINS.map((t, i) => {
    const p = across(i, y + r - 24 - NOTE_H);
    return note(p.x, p.y, t, HUE.gains.note);
  });
  const pains = PAINS.map((t, i) => {
    const p = across(i, y + r + 24);
    return note(p.x, p.y, t, HUE.pains.note);
  });
  const jobs = JOBS.map((t, i) =>
    note(chordX + 16, y + r - 88 + i * (NOTE_H + 12), t, HUE.jobs.note, 170, NOTE_H),
  );
  elements.push(...gains, ...pains, ...jobs);
  // Ranks on the profile's notes: most important first.
  for (const group of [gains, pains, jobs])
    group.forEach((n, i) =>
      elements.push({
        ...createShape('step', n.x - 12, n.y - 12),
        width: 26,
        height: 26,
        label: String(i + 1),
        textBold: true,
        chipLook: 'quiet',
        fillColor: PAPER,
        strokeColor: '#94a3b8',
        textColor: INK,
        themeLockFill: true,
        attachedTo: n.id,
        attachAt: 'top-left',
        ...CONTENT,
      }),
    );
  return { elements, gains, pains, jobs };
}

// A fit line: dashed, curving from what the business offers to what it answers, a dot at each end.
function fit(from: StickyElement, to: StickyElement, colour: string): Element {
  return {
    ...createPinnedArrow(from.id, 'e', to.id, 'w'),
    arrowEnds: 'both',
    arrowheadShape: 'circle',
    arrowStyle: 'curved',
    strokeColor: colour,
    strokeWidth: 2.5,
    strokeStyle: 'dashed',
    routeBehind: false,
    ...CONTENT,
  };
}

// The session row: a timer, a vote on the strongest fit and the team's read of it, each under its label.
function tools(x: number, y: number): Element[] {
  const label = (text: string, at: number): Element => ({
    ...createText(at, y),
    width: TOOL_W,
    height: TOOL_LABEL_H,
    label: text,
    textSize: 'sm',
    textBold: true,
    textAlignX: 'left',
    ...SCAFFOLD,
  });
  const col = (i: number) => x + i * (TOOL_W + 40);
  const below = y + TOOL_LABEL_H + 4;
  return [
    label('15 minutes a side', col(0)),
    {
      ...createShape('session-button', col(0), below),
      width: TOOL_W,
      height: 64,
      session: { tool: 'timer', minutes: 15 },
      ...CONTENT,
    },
    label('Which fit is strongest?', col(1)),
    {
      ...createShape('session-button', col(1), below),
      width: TOOL_W,
      height: 64,
      session: { tool: 'vote', dots: 3 },
      ...CONTENT,
    },
    label('How strong is the fit?', col(2)),
    {
      ...createShape('rating', col(2), below + 12),
      width: 220,
      height: 40,
      rating: 3,
      strokeColor: '#f59e0b',
      ...CONTENT,
    },
  ];
}
