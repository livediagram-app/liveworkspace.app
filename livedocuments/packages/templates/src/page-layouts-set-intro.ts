// The Intro infographic layouts built for Work Tracker 1739 (docs/specs/007-editor/pages-mode.md "Layouts", Intro):
// the pages that open a document or a part of it, each built for one opening job and led by one thing (the title,
// the part's number, the question, the leader's words, the event's name). Pure builders on the page kit, laid out in
// units of the page's short side, so a tall page (A4, Letter, a 4:5 post, a story), a square and a landscape page
// each get their own arrangement. Colours are the theme's: the quieter ink is the theme's own at MUTED_INK, the
// accent a shape bound to the Bold preset, hairlines a neutral sliver, so a theme change or a dark page re-inks them.
import type { Element } from '@livedocuments/document';
import { kit, type Kit, type LayoutBox } from './page-layout-kit';
import type { PageLayout } from './page-layouts';
import { accentShape, hairline, labelPx, muted, slideType } from './slide-layout-kit';

export type IntroSetLayoutId = 'question-cover' | 'foreword' | 'programme-cover';

// A page is tall once it is this many times taller than wide; wide is the kit's own (Kit.wide); square between.
const TALL_RATIO = 1.15;
type PageShape = 'wide' | 'square' | 'tall';
const shapeOf = (k: Kit): PageShape =>
  k.wide ? 'wide' : k.box.height > k.box.width * TALL_RATIO ? 'tall' : 'square';

// Type `units` of the page's short side tall (large text scaled), and the same in bold.
const type = (k: Kit, units: number) => slideType(k, units);
const bold = (k: Kit, units: number) => ({ ...slideType(k, units), textBold: true });

/** A line of tracked capitals in the quieter ink: an eyebrow, a header's fact, a list's name. */
function kicker(k: Kit, x: number, y: number, w: number, label: string, right = false): Element {
  return muted(
    k.text(x, y, w, k.u * 4.5, label, {
      ...bold(k, 2.3),
      textCase: 'upper',
      letterSpacing: 0.12,
      textAlignY: 'middle',
      ...(right ? { textAlignX: 'right' as const } : {}),
    }),
  );
}

/** Who and what on the left, a second fact on the right, over a full-width hairline. */
function header(k: Kit, left: string, right: string): Element[] {
  const { width: W } = k.box;
  return [
    kicker(k, 0, 0, W * 0.62, left),
    kicker(k, W * 0.5, 0, W * 0.5, right, true),
    hairline(k, 0, k.u * 6.5, W),
  ];
}

/** Display type held to the top of its box, so longer words wrap and then shrink rather than spill. */
function display(k: Kit, x: number, y: number, w: number, h: number, label: string, units: number) {
  return k.text(x, y, w, h, label, { ...bold(k, units), textAlignY: 'top' });
}

/** The lead under a title, in the quieter ink. */
function lead(k: Kit, x: number, y: number, w: number, h: number, label: string, units = 3.6) {
  return muted(k.text(x, y, w, h, label, type(k, units)));
}

/** Labelled facts across a row over a hairline: a small quiet label over its value in bold, each. */
function facts(
  k: Kit,
  x: number,
  y: number,
  w: number,
  rows: readonly (readonly [string, string])[],
  units = 3.1,
): Element[] {
  const { u } = k;
  const gap = u * 4;
  const cw = (w - gap * (rows.length - 1)) / rows.length;
  return [
    hairline(k, x, y - u * 4, w),
    ...rows.flatMap(([label, value], i) => [
      muted(k.text(x + i * (cw + gap), y, cw, u * 4, label, type(k, 2.4))),
      k.text(x + i * (cw + gap), y + u * 4.5, cw, u * 5.5, value, bold(k, units)),
    ]),
  ];
}

const roundPhoto = (k: Kit, x: number, y: number, d: number): Element => ({
  ...k.image(x, y, d, d),
  borderRadius: 'full',
});

// ---------- Title Page: the front of a guide, handout or one-page report.

const TITLE = {
  header: ['Harbour & Co · People team', 'Edition 3 · 2027'] as const,
  title: 'Your first ninety days as a manager',
  lead: 'What to do in your first week, month and quarter, and who to ask when you are stuck.',
  facts: [
    ['Written by', 'Priya Raman'],
    ['For', 'New line managers'],
    ['Read time', '12 minutes'],
  ] as const,
};

/** Title Page: a header line, the title set huge, a lead, a picture and three labelled facts. */
function titlePage(k: Kit): Element[] {
  const { width: W, height: H } = k.box;
  const { u } = k;
  const shape = shapeOf(k);
  const factsY = H - u * 10;
  const top = header(k, ...TITLE.header);
  if (shape === 'tall') {
    const picY = u * 76;
    const picH = factsY - u * 9 - picY;
    return [
      ...top,
      display(k, 0, u * 15, W * 0.94, u * 40, TITLE.title, 10.5),
      lead(k, 0, u * 57, W * 0.84, u * 14, TITLE.lead),
      // A picture where the page has room for one (every tall page in the catalogue has).
      ...(picH > u * 20 ? [k.image(0, picY, W, picH)] : []),
      ...facts(k, 0, factsY, W, TITLE.facts),
    ];
  }
  // Square or wide: the words down the left, the picture beside them.
  const colW = shape === 'wide' ? W * 0.5 : W * 0.56;
  const picX = colW + u * 6;
  return [
    ...top,
    display(k, 0, u * 14, colW, u * 40, TITLE.title, 8.2),
    lead(k, 0, u * 56, colW, u * 17, TITLE.lead, 3.2),
    k.image(picX, u * 14, W - picX, factsY - u * 23),
    ...facts(k, 0, factsY, W, TITLE.facts, 3.1),
  ];
}

// ---------- Section Divider: opens each part of a longer document.

const PARTS = [
  ['Your first week', '3'],
  ['Your first month', '9'],
  ['Your first quarter', '15'],
  ['Where to get help', '21'],
] as const;
// The part this sample opens (its index in PARTS).
const CURRENT_PART = 1;
const SECTION = {
  header: ['Your first ninety days', 'Part 2 of 4'] as const,
  number: '02',
  title: 'Your first month',
  lead: 'Agree what good looks like with your manager, then with each person on your team.',
};

/** Every part down a column, a hairline between, this one marked by an accent dot and its name in bold. */
function partsList(k: Kit, x: number, y: number, w: number, rowH: number): Element[] {
  const { u } = k;
  return PARTS.flatMap(([name, page], i) => {
    const ry = y + i * rowH;
    const here = i === CURRENT_PART;
    const ink = (el: Element) => (here ? el : muted(el));
    const dot = u * 2.6;
    return [
      ...(i > 0 ? [hairline(k, x, ry, w)] : []),
      ...(here
        ? [accentShape(k, 'circle', x, ry + (rowH - dot) / 2, dot, dot, { strokeWidth: 'none' })]
        : []),
      ink(k.text(x + u * 5, ry, u * 9, rowH, `0${i + 1}`, { ...bold(k, 3), textAlignY: 'middle' })),
      ink(
        k.text(x + u * 15, ry, w - u * 30, rowH, name, {
          ...type(k, 3),
          textBold: here,
          textAlignY: 'middle',
        }),
      ),
      muted(
        k.text(x + w - u * 14, ry, u * 14, rowH, `p. ${page}`, {
          ...type(k, 2.6),
          textAlignX: 'right',
          textAlignY: 'middle',
        }),
      ),
    ];
  });
}

/** Section Divider: where it is over a hairline, the part's number set huge, its title and a line, and every part
 *  of the document listed at the foot with this one marked. */
function sectionDivider(k: Kit): Element[] {
  const { width: W, height: H } = k.box;
  const { u } = k;
  const shape = shapeOf(k);
  const top = header(k, ...SECTION.header);
  if (shape === 'wide') {
    const colW = W * 0.5;
    const lx = colW + u * 10;
    const rowH = u * 9;
    const listY = H - rowH * PARTS.length;
    return [
      ...top,
      k.text(0, u * 12, colW, u * 34, SECTION.number, { ...bold(k, 28), textAlignY: 'top' }),
      display(k, 0, u * 50, colW, u * 20, SECTION.title, 8),
      lead(k, 0, u * 72, colW, u * 20, SECTION.lead, 3.2),
      kicker(k, lx, listY - u * 8, W - lx, 'In this guide'),
      ...partsList(k, lx, listY, W - lx, rowH),
    ];
  }
  const tall = shape === 'tall';
  // The number grows with a taller page (a story), from 32 units on a 4:5 post to 60.
  const big = tall ? Math.min(60, Math.max(32, 42 + (H / u - 148) * 0.5)) : 20;
  const rowH = tall ? u * 9 : u * 6.5;
  const listY = H - rowH * PARTS.length;
  const titleY = u * (14 + big * 1.15);
  return [
    ...top,
    k.text(0, u * 12, W, u * big * 1.15, SECTION.number, { ...bold(k, big), textAlignY: 'top' }),
    // Room for a title of two lines, so a longer one wraps rather than shrinking to a whisper.
    display(k, 0, titleY, W * 0.9, u * (tall ? 20 : 16), SECTION.title, tall ? 8.5 : 6.5),
    lead(k, 0, titleY + u * (tall ? 21 : 16.5), W * 0.8, u * 12, SECTION.lead, tall ? 3.6 : 3.1),
    kicker(k, 0, listY - u * 7, W, 'In this guide'),
    ...partsList(k, 0, listY, W, rowH),
  ];
}

// ---------- Big Question: an explainer that opens on the question it answers.

const QUESTION = {
  eyebrow: 'An explainer from Greenleaf Coffee',
  question: 'Where does the money from a £4 coffee actually go?',
  source: 'Source: Greenleaf cost study, 2026',
};
const INSIDE = [
  ['The beans', 'What the farmer is paid, and why it moves'],
  ['The shop', 'Rent, staff and milk: the biggest slice'],
  ['The rest', 'Tax, cups and the profit that is left'],
] as const;

/** One of what is inside: a numbered accent disc, a name in bold and a line under it, under a hairline. */
function insideRow(
  k: Kit,
  x: number,
  y: number,
  w: number,
  h: number,
  i: number,
  nameUnits = 3.2,
  lineUnits = 2.7,
): Element[] {
  const { u } = k;
  const [name, line] = INSIDE[i]!;
  const d = u * 7;
  const tx = x + d + u * 4;
  return [
    hairline(k, x, y, w),
    accentShape(k, 'circle', x, y + u * 3, d, d, {
      label: `${i + 1}`,
      textBold: true,
      textSize: labelPx(k, 3.2),
    }),
    k.text(tx, y + u * 2, w - d - u * 4, u * (nameUnits + 1.8), name, bold(k, nameUnits)),
    // The line keeps room for its descenders on a square page's shorter rows.
    muted(
      k.text(
        tx,
        y + u * (nameUnits + 3.3),
        w - d - u * 4,
        h - u * (nameUnits + 3.8),
        line,
        type(k, lineUnits),
      ),
    ),
  ];
}

/** Big Question: an eyebrow, the question set as large as the page allows, and what the page goes on to answer. */
function questionCover(k: Kit): Element[] {
  const { width: W, height: H } = k.box;
  const { u } = k;
  const shape = shapeOf(k);
  const source = (w: number) =>
    muted(k.text(0, H - u * 4, w, u * 4, QUESTION.source, type(k, 2.4)));
  if (shape === 'wide') {
    // The question large down the left; the parts held together beside it, their tops level with the question's,
    // with the room to set each line on one or two lines.
    const qW = W * 0.5;
    const lx = qW + u * 8;
    const rowH = u * 19;
    return [
      kicker(k, 0, 0, qW, QUESTION.eyebrow),
      display(k, 0, u * 9, qW, u * 76, QUESTION.question, 11),
      source(qW),
      kicker(k, lx, u * 9, W - lx, 'Inside'),
      ...INSIDE.flatMap((_, i) => insideRow(k, lx, u * 17 + i * rowH, W - lx, rowH, i, 3.8, 3.1)),
    ];
  }
  const tall = shape === 'tall';
  const rowH = tall ? u * 13 : u * 10.5;
  const listY = H - u * 7 - rowH * INSIDE.length;
  // The question grows a little with a taller page (a story), never past a size its longest word fits across.
  const qUnits = Math.min(14.5, 12.5 + Math.max(0, H / u - 148) * 0.06);
  return [
    kicker(k, 0, 0, W, QUESTION.eyebrow),
    display(k, 0, u * 9, W * 0.96, listY - u * 20, QUESTION.question, tall ? qUnits : 8.5),
    kicker(k, 0, listY - u * 7, W, 'Inside'),
    ...INSIDE.flatMap((_, i) => insideRow(k, 0, listY + i * rowH, W, rowH, i)),
    source(W),
  ];
}

// ---------- Foreword: a leader's note that opens a report.

const FOREWORD = {
  kicker: 'Foreword',
  headline: 'This was the year our members took the lead.',
  body: 'When we set out our plan two years ago, we hoped a handful of communities would run their own energy projects. Thirty-eight did, and most of them asked us for less help, not more.\n\nThis report is their story as much as ours: what worked, what we would do differently, and where we go next.',
  name: 'Helen Achterberg',
  role: 'Chair, Northwind Trust',
};

/** Who wrote it, under a hairline: a round photo, the name in bold and the role in the quieter ink. */
function signature(k: Kit, x: number, y: number, w: number): Element[] {
  const { u } = k;
  const d = u * 12;
  const tx = x + d + u * 4;
  return [
    hairline(k, x, y, w),
    roundPhoto(k, x, y + u * 5, d),
    k.text(tx, y + u * 6, w - d - u * 4, u * 5, FOREWORD.name, bold(k, 3.2)),
    muted(k.text(tx, y + u * 11.5, w - d - u * 4, u * 5, FOREWORD.role, type(k, 2.8))),
  ];
}

/** Foreword: the letter's one line set large, the letter itself, and who signed it. */
function foreword(k: Kit): Element[] {
  const { width: W, height: H } = k.box;
  const { u } = k;
  const shape = shapeOf(k);
  const signY = H - u * 18;
  if (shape !== 'tall') {
    // Square or wide: the line and signature down the left, the letter beside them.
    const colW = W * 0.46;
    const bx = colW + u * 8;
    const wide = shape === 'wide';
    return [
      kicker(k, 0, 0, colW, FOREWORD.kicker),
      display(k, 0, u * 9, colW, signY - u * 15, FOREWORD.headline, wide ? 7.5 : 7),
      ...signature(k, 0, signY, colW),
      k.text(bx, u * 9, W - bx, H - u * 9, FOREWORD.body, type(k, wide ? 3.2 : 3.4)),
    ];
  }
  return [
    kicker(k, 0, 0, W, FOREWORD.kicker),
    display(k, 0, u * 9, W * 0.94, u * 44, FOREWORD.headline, 9.5),
    k.text(0, u * 56, W * 0.94, signY - u * 60, FOREWORD.body, type(k, 4.6)),
    ...signature(k, 0, signY, W),
  ];
}

// ---------- Programme Cover: the front of an event's programme.

const PROGRAMME = {
  event: 'Fieldwork Summit 2027',
  title: 'Build what lasts',
  lead: 'Two days of talks and workshops on making products people keep using.',
  facts: [
    ['When', '14 and 15 January'],
    ['Where', 'Leeds Playhouse'],
    ['Programme', '32 sessions'],
  ] as const,
  keynote: ['Opening keynote · 09:30', 'Maya Okafor', 'The next ten years of onboarding'] as const,
  days: [
    ['Day 1 · 14 January', 'Talks on product, research and design'],
    ['Day 2 · 15 January', 'Hands-on workshops and a closing panel'],
    ['Evening · 14 January', 'Dinner and live music in the city'],
  ] as const,
};

/** What is on, under a quiet "What's on": each part of the event under a hairline, its day in bold and a line on
 *  it. Stacked, the line sits under the day; otherwise beside it. */
function whatsOn(
  k: Kit,
  x: number,
  y: number,
  w: number,
  rowH: number,
  stacked: boolean,
  units: number,
): Element[] {
  const { u } = k;
  const dayW = stacked ? w : w * 0.36;
  return [
    kicker(k, x, y, w, "What's on"),
    ...PROGRAMME.days.flatMap(([day, line], i) => {
      const ry = y + u * 7 + i * rowH;
      const lx = stacked ? x : x + dayW + u * 3;
      const ly = stacked ? ry + u * (units + 4) : ry + u * 2;
      return [
        hairline(k, x, ry, w),
        k.text(x, ry + u * 2, dayW, u * (units + 1.8), day, bold(k, units)),
        muted(k.text(lx, ly, x + w - lx, rowH - (ly - ry) - u, line, type(k, units * 0.92))),
      ];
    }),
  ];
}

/** A title set on the foot of its box, so a short one sits on the lead under it and a long one grows upwards. */
const onLead = (el: Element): Element => ({ ...el, textAlignY: 'bottom' }) as Element;

/** The event's name in an accent pill, sized to its words. */
function eventPill(k: Kit, label: string): Element {
  const { u } = k;
  const units = 2.4;
  return accentShape(k, 'square', 0, 0, u * (6 + label.length * units * 0.66), u * 6.5, {
    label,
    borderRadius: 'full',
    textBold: true,
    textSize: labelPx(k, units),
  });
}

/** The opening keynote: a round photo, the slot in tracked capitals, the speaker in bold and the talk's title. */
function keynote(k: Kit, x: number, y: number, w: number): Element[] {
  const { u } = k;
  const d = u * 16;
  const tx = x + d + u * 5;
  const tw = w - d - u * 5;
  const [slot, name, talk] = PROGRAMME.keynote;
  return [
    roundPhoto(k, x, y, d),
    kicker(k, tx, y, tw, slot),
    k.text(tx, y + u * 5, tw, u * 5.5, name, bold(k, 3.6)),
    muted(k.text(tx, y + u * 11, tw, u * 5, talk, type(k, 3))),
  ];
}

/** Programme Cover: the event in an accent pill, its name set huge, a lead, the opening keynote and when, where
 *  and what is on as labelled facts. */
function programmeCover(k: Kit): Element[] {
  const { width: W, height: H } = k.box;
  const { u } = k;
  const shape = shapeOf(k);
  const factsY = H - u * 10;
  if (shape === 'wide') {
    // The theme, lead and keynote down the left, what is on down the right, the facts across the foot.
    const colW = W * 0.54;
    const rx = colW + u * 8;
    return [
      eventPill(k, PROGRAMME.event),
      onLead(display(k, 0, u * 10, colW, u * 28, PROGRAMME.title, 12)),
      lead(k, 0, u * 40, colW, u * 12, PROGRAMME.lead, 3.2),
      hairline(k, 0, u * 56, colW),
      ...keynote(k, 0, u * 61, colW),
      ...whatsOn(k, rx, u * 10, W - rx, u * 22, true, 3.6),
      ...facts(k, 0, factsY, W, PROGRAMME.facts, 3),
    ];
  }
  const tall = shape === 'tall';
  if (!tall) {
    // Square: the theme and lead, what is on across the page, the keynote under it and the facts at the foot.
    return [
      eventPill(k, PROGRAMME.event),
      onLead(display(k, 0, u * 10, W, u * 20, PROGRAMME.title, 11)),
      lead(k, 0, u * 31, W * 0.84, u * 10, PROGRAMME.lead, 3.4),
      ...whatsOn(k, 0, u * 43, W, u * 6, false, 2.9),
      hairline(k, 0, u * 67.5, W),
      ...keynote(k, 0, u * 71, W),
      ...facts(k, 0, factsY, W, PROGRAMME.facts, 2.9),
    ];
  }
  // Tall, laid from the foot up: the facts, the keynote over a hairline, what is on, then the lead and the theme,
  // set as large as the room above allows (smaller on a US Letter page or a 4:5 post).
  const keyY = factsY - u * 26;
  const rowH = H / u < 140 ? u * 7 : u * 8;
  const onY = keyY - u * 14 - rowH * PROGRAMME.days.length;
  const titleUnits = Math.min(16.5, (onY / u - 29) / 2.45);
  const titleH = u * titleUnits * 2.45;
  return [
    eventPill(k, PROGRAMME.event),
    display(k, 0, u * 13, W, titleH, PROGRAMME.title, titleUnits),
    lead(k, 0, u * 15 + titleH, W * 0.84, u * 12, PROGRAMME.lead, 4),
    ...whatsOn(k, 0, onY, W, rowH, false, 3.1),
    hairline(k, 0, keyY - u * 5, W),
    ...keynote(k, 0, keyY, W),
    ...facts(k, 0, factsY, W, PROGRAMME.facts, 3.1),
  ];
}

export const buildTitlePage = (b: LayoutBox) => titlePage(kit(b));
export const buildSectionDivider = (b: LayoutBox) => sectionDivider(kit(b));

// The new Intro layouts; Title Page and Section Divider keep their ids in page-layouts.ts, rebuilt here.
export const INTRO_SET_LAYOUTS: readonly PageLayout[] = [
  {
    id: 'question-cover',
    category: 'intro',
    label: 'Big Question',
    description: "An explainer's question set huge, and three parts inside",
    whenToUse:
      'An explainer front opening on its question. Not a quiz. Fill question (under 12 words), eyebrow, three parts, source.',
    build: (b) => questionCover(kit(b)),
  },
  {
    id: 'foreword',
    category: 'intro',
    label: 'Foreword',
    description: "A leader's letter: its key line large, the letter, a signed photo",
    whenToUse:
      "A leader's note opening a report. Not a lone quote (Quote). Fill key line (under 12 words), two paragraphs, name, role.",
    build: (b) => foreword(kit(b)),
  },
  {
    id: 'programme-cover',
    category: 'intro',
    label: 'Programme Cover',
    description: 'The event in a pill, its theme huge, the keynote, when and where',
    whenToUse:
      'An event programme front. Not an invitation (Event). Fill event, theme (under 5 words), lead, keynote, when, where.',
    build: (b) => programmeCover(kit(b)),
  },
];
