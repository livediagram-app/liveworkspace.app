// The Agenda infographic layouts built for Work Tracker 1740 (docs/specs/007-editor/pages-mode.md "Layouts", Agenda):
// the pages that say what is coming, each built for one job (a day's running order, a report's contents, a meeting's
// items, what a session will leave people able to do, a course week by week, a newsletter's issue, a conference's
// rooms) and led by one thing. Pure builders on the page kit, laid out in units of the page's short side, so a tall
// page (A4, Letter, a 4:5 post, a story), a square and a landscape page each get their own arrangement. Colours are
// the theme's: the quieter ink is the theme's own at MUTED_INK, the accent a shape bound to the Bold preset, tints the
// Soft preset and hairlines a neutral sliver, so a theme change or a dark page re-inks every part. This file holds the
// running order, the contents and the meeting agenda; page-layouts-set-agenda-2.ts the rest and the catalogue entries.
import { LABEL_LINE_HEIGHT, type Element } from '@livedocuments/document';
import type { Kit } from './page-layout-kit';
import {
  accentNumber,
  accentShape,
  hairline,
  HAIRLINE_FILL,
  labelPx,
  labelledFact,
  muted,
  tagPill,
  type TagTone,
} from './slide-layout-kit';
import { bold, display, facts, header, kicker, lead, shapeOf, type } from './page-layout-tall-kit';

/** A vertical hairline: the spine a list of times or weeks hangs on. */
export function railLine(k: Kit, x: number, y: number, h: number): Element {
  return k.shape('square', x, y, Math.max(1, k.u * 0.18), h, {
    label: '',
    fillColor: HAIRLINE_FILL,
    strokeColor: 'transparent',
    strokeWidth: 'none',
    opacity: 0.55,
  });
}

/** A row's words set level with each other: vertically centred in the row's band. */
export function rowText(
  k: Kit,
  x: number,
  y: number,
  w: number,
  h: number,
  label: string,
  units: number,
  extra: Partial<Extract<Element, { type: 'text' }>> = {},
): Element {
  return k.text(x, y, w, h, label, { ...type(k, units), textAlignY: 'middle', ...extra });
}

// ---------- Agenda: a day's running order on a time rail.

// A slot: its time, the session and, for a session, who and where; a break has no detail and is drawn quieter.
type Slot = readonly [time: string, session: string, detail?: string];
export const DAY = {
  header: ['Fieldwork Summit 2027 · Day 1', 'Thursday 14 January'] as const,
  title: 'Thursday, hour by hour',
  lead: 'Every session is in the main hall unless it says otherwise. Doors open at 08:30.',
  slots: [
    ['08:30', 'Doors and coffee'],
    ['09:30', 'The next ten years of onboarding', 'Maya Okafor · Opening keynote'],
    ['10:30', 'Research that changes roadmaps', 'Dev Kapoor · Main hall'],
    ['11:15', 'Break'],
    ['11:45', 'Pricing for teams: a panel', 'Three founders · Studio 2'],
    ['12:45', 'Lunch in the garden room'],
    ['14:00', 'Workshops: pick one of three', 'Floors 2 and 3'],
    ['16:30', 'Drinks on the roof terrace'],
  ] as readonly Slot[],
  facts: [
    ['Wifi', 'Fieldwork-guest'],
    ['Help desk', 'In the foyer'],
    ['Your ticket', 'The QR code'],
  ] as const,
};
// The slot that leads the day (the keynote): marked by an accent dot.
const KEYNOTE = 1;
// Who and where under a session, as a share of the session's type.
const DETAIL_SHARE = 0.82;

/** The slots down a rail: each time in bold on the left, a dot on the rail (the keynote's in the accent), the session
 *  in bold and who and where under it; a break is one quiet line with no dot. `units` is the session's type. */
function timeRail(k: Kit, x: number, y: number, w: number, rowH: number, units: number): Element[] {
  const { u } = k;
  const timeW = u * units * 4.2;
  const railX = x + timeW + u * 2;
  const tx = railX + u * 5;
  const tw = x + w - tx;
  const lineH = u * units * 1.35;
  const slots = DAY.slots;
  // The keynote's row sits on a soft panel, so after the title it is what the eye finds first.
  const panelY = y + KEYNOTE * rowH - u * 1.5;
  // Never shorter than the row's two lines: on a 4:5 post the rows sit close enough for the second to run off it.
  const panelH = Math.max(
    rowH - u * 0.5,
    lineH + u * (units * DETAIL_SHARE * LABEL_LINE_HEIGHT + 2.3),
  );
  return [
    k.shape('square', tx - u * 3, panelY, x + w - tx + u * 3, panelH, {
      label: '',
      borderRadius: 'md',
    }),
    railLine(k, railX, y + lineH / 2, rowH * (slots.length - 1)),
    ...slots.flatMap(([time, session, detail], i) => {
      const ry = y + i * rowH;
      const ink = (el: Element) => (detail ? el : muted(el));
      const here = i === KEYNOTE;
      const d = u * (here ? 3.4 : 2.2);
      // The dot is built after the session's words, so an agent reads the session as a line of the list, not a
      // bullet point (a dot just before a text marks it as one).
      return [
        ink(k.text(x, ry, timeW, lineH, time, bold(k, units))),
        ink(k.text(tx, ry, tw, lineH, session, detail ? bold(k, units) : type(k, units))),
        ...(detail
          ? [
              here
                ? accentShape(k, 'circle', railX - d / 2, ry + (lineH - d) / 2, d, d, {
                    strokeWidth: 'none',
                  })
                : k.shape('circle', railX - d / 2, ry + (lineH - d) / 2, d, d, {
                    label: '',
                    fillColor: HAIRLINE_FILL,
                    strokeColor: 'transparent',
                    strokeWidth: 'none',
                  }),
            ]
          : []),
        ...(detail
          ? [
              muted(
                k.text(tx, ry + lineH, tw, Math.max(u * 4, rowH - lineH), detail, {
                  ...type(k, units * DETAIL_SHARE),
                }),
              ),
            ]
          : []),
      ];
    }),
  ];
}

/** Agenda: a header line, the title and a lead, the day's slots down a time rail and the day's facts at the foot. */
export function agendaDay(k: Kit): Element[] {
  const { width: W, height: H } = k.box;
  const { u } = k;
  const shape = shapeOf(k);
  const top = header(k, ...DAY.header);
  const n = DAY.slots.length;
  if (shape === 'wide') {
    // The title, lead and facts down the left; the rail down the right.
    const colW = W * 0.34;
    const rx = W * 0.4;
    const railTop = u * 12;
    return [
      ...top,
      // Stacked close: the title's box holds two lines (a longer title shrinks to it), the lead under it, the facts
      // under the lead, so no band opens down the column.
      display(k, 0, u * 12, colW, u * 20, DAY.title, 7.5),
      lead(k, 0, u * 34, colW, u * 16, DAY.lead, 3.1),
      ...DAY.facts.flatMap(([label, value], i) =>
        labelledFact(k, 0, u * 54 + i * u * 12, colW, label, value),
      ),
      ...timeRail(k, rx, railTop, W - rx, (H - railTop) / n, 3.3),
    ];
  }
  if (shape === 'square') {
    const railTop = u * 31;
    return [
      ...top,
      display(k, 0, u * 11, W, u * 9, DAY.title, 6.4),
      lead(k, 0, u * 20.5, W * 0.9, u * 8, DAY.lead, 2.8),
      ...timeRail(k, 0, railTop, W, (H - railTop) / n, 2.9),
    ];
  }
  // Tall: the title, a lead, the rail and the facts across the foot; a shorter page (US Letter, a 4:5 post) sets the
  // title a step smaller and the rows closer.
  const roomy = H / u >= 140;
  const railTop = roomy ? u * 50 : u * 44;
  const rowH = Math.min(u * 15, (H - u * 18 - railTop) / n);
  return [
    ...top,
    // Narrow enough that the day's name breaks onto a line of its own.
    display(k, 0, u * 11, W * (roomy ? 0.64 : 0.56), u * 22, DAY.title, roomy ? 8.6 : 7.6),
    lead(k, 0, u * (roomy ? 35 : 31), W * 0.86, u * 10, DAY.lead, roomy ? 3.3 : 3.1),
    ...timeRail(k, 0, railTop, W, rowH, Math.min(3.4, (rowH / u - 1) / 2.5)),
    ...facts(k, 0, H - u * 10, W, DAY.facts),
  ];
}

// ---------- Contents: a report's chapters, one marked to start with.

export const REVIEW = {
  header: ['Northwind Trust · Annual review 2027', 'Six chapters · 28 pages'] as const,
  title: 'Contents',
  lead: 'The year our members took the lead, in six chapters.',
  chapters: [
    ['01', 'Foreword', 'A note from our chair, Helen Achterberg', '3'],
    ['02', 'The year at a glance', 'Start here: thirty-eight projects in twelve numbers', '4'],
    ['03', 'Members who led', 'Six projects, told by the people who ran them', '8'],
    ['04', 'Money', 'Where every pound came from, and where it went', '16'],
    ['05', 'People', 'The staff and 400 volunteers behind it all', '20'],
    ['06', 'What comes next', 'Our plan for 2028, and how to join in', '24'],
  ] as const,
};
// The chapter a reader should start with: its number in an accent disc.
const START_HERE = 1;

/** The chapters down a column, a hairline over each: its number (muted, or in an accent disc for the one to start
 *  with), its name in bold, a quiet line and its page on the right. `units` is the name's type. */
function chapterRows(
  k: Kit,
  x: number,
  y: number,
  w: number,
  rowH: number,
  units: number,
): Element[] {
  const { u } = k;
  const numW = u * units * 4;
  const pageW = u * 12;
  const nx = x + numW;
  const nw = w - numW - pageW;
  const nameH = u * units * 1.4;
  return REVIEW.chapters.flatMap(([n, name, line, page], i) => {
    const ry = y + i * rowH;
    const pad = Math.min(u * 3, rowH * 0.18);
    const d = u * units * 2.2;
    return [
      hairline(k, x, ry, w),
      i === START_HERE
        ? accentNumber(k, x, ry + pad, d, n)
        : muted(k.text(x, ry + pad, numW, u * units * 2.2, n, bold(k, units * 1.5))),
      k.text(nx, ry + pad, nw, nameH, name, bold(k, units)),
      muted(k.text(nx, ry + pad + nameH, nw, rowH - pad - nameH, line, type(k, units * 0.76))),
      k.text(x + w - pageW, ry + pad, pageW, nameH, page, {
        ...bold(k, units),
        textAlignX: 'right',
      }),
    ];
  });
}

/** Contents: a header line, the word set huge with a lead, and six chapters, each its number, name, line and page. */
export function contentsPage(k: Kit): Element[] {
  const { width: W, height: H } = k.box;
  const { u } = k;
  const shape = shapeOf(k);
  const top = header(k, ...REVIEW.header);
  const n = REVIEW.chapters.length;
  if (shape === 'wide') {
    // The word, lead and a picture down the left; the chapters down the right.
    const colW = W * 0.36;
    const rx = W * 0.42;
    const rowsTop = u * 12;
    return [
      ...top,
      display(k, 0, u * 11, colW, u * 15, REVIEW.title, 11),
      lead(k, 0, u * 28, colW, u * 13, REVIEW.lead, 3.2),
      k.image(0, u * 46, colW, H - u * 46),
      ...chapterRows(k, rx, rowsTop, W - rx, (H - rowsTop) / n, 3.4),
    ];
  }
  if (shape === 'square') {
    // The word with the lead beside it, the chapters under them.
    const rowsTop = u * 29;
    return [
      ...top,
      display(k, 0, u * 10, W * 0.5, u * 14, REVIEW.title, 10.5),
      lead(k, W * 0.52, u * 12, W * 0.48, u * 12, REVIEW.lead, 2.9),
      ...chapterRows(k, 0, rowsTop, W, (H - rowsTop) / n, 3.2),
    ];
  }
  const rowsTop = u * 46;
  const rowH = Math.min(u * 22, (H - rowsTop) / n);
  return [
    ...top,
    display(k, 0, u * 11, W, u * 19, REVIEW.title, 15),
    lead(k, 0, u * 31, W * 0.86, u * 10, REVIEW.lead, 3.6),
    ...chapterRows(k, 0, rowsTop, W, rowH, Math.min(3.8, rowH / u / 4)),
  ];
}

// ---------- Meeting Agenda: a working meeting's purpose, its items with owners, and where the time goes.

// An item: what it is, its lead's initials and name, what it needs from the room and its minutes.
type Item = readonly [item: string, initials: string, who: string, need: string, minutes: number];
export const MEETING = {
  header: ['Product leadership · Weekly review', 'Monday 18 January'] as const,
  purpose: 'Decide which onboarding bet we fund in Q1',
  facts: [
    ['When', '10:00 to 10:45'],
    ['Where', 'Room 4 and online'],
    ['Chair', 'Priya Raman'],
  ] as const,
  items: [
    ["Last week's actions", 'PR', 'Priya', 'Update', 5],
    ['December churn: what changed', 'AL', 'Ana', 'Update', 5],
    ['Onboarding bets: fund one', 'MO', 'Maya', 'Decide', 20],
    ['Q1 hiring plan', 'DK', 'Dev', 'Discuss', 10],
    ['Actions and owners', 'PR', 'Priya', 'Agree', 5],
  ] as readonly Item[],
  before: 'Read the onboarding bets one-pager and bring one question for Maya.',
};
const TOTAL_MINUTES = MEETING.items.reduce((sum, item) => sum + item[4], 0);
// How each need is drawn: the decision solid in the accent, the rest outlined, so only the decision stands out (a
// tinted pill reads as solid on a dark page).
const toneOf = (need: string): TagTone => (need === 'Decide' ? 'accent' : 'outline');

/** Where the time goes: one bar of blocks as wide as each item's minutes, numbered as the items are, the decision's in
 *  the accent and the rest tinted, under a quiet "Where the 45 minutes go". */
function timeBar(k: Kit, x: number, y: number, w: number, h: number): Element[] {
  const { u } = k;
  const gap = u * 1;
  const span = w - gap * (MEETING.items.length - 1);
  let at = x;
  return [
    kicker(k, x, y, w, `Where the ${TOTAL_MINUTES} minutes go`),
    ...MEETING.items.map(([, , , need, minutes], i) => {
      const bw = (span * minutes) / TOTAL_MINUTES;
      const el = tagPill(
        k,
        need === 'Decide' ? 'accent' : 'tint',
        at,
        y + u * 6,
        bw,
        h,
        String(i + 1),
        { borderRadius: 'md', textSize: labelPx(k, 2.8) },
      );
      at += bw + gap;
      return el;
    }),
  ];
}

/** The items as rows under quiet column names: number, item in bold, the lead (an initials disc and name), what it
 *  needs as a pill and its minutes. */
function itemRows(k: Kit, x: number, y: number, w: number, rowH: number, units: number): Element[] {
  const { u } = k;
  const numW = u * 5;
  const minW = u * 9;
  const pillW = u * 14;
  const pillX = x + w - minW - pillW - u;
  const whoW = u * 17;
  const whoX = pillX - whoW - u * 2;
  const itemW = whoX - x - numW - u * 2;
  const disc = u * 7;
  const head = (hx: number, hw: number, label: string, right = false) =>
    kicker(k, hx, y, hw, label, right);
  const top = y + u * 6;
  return [
    head(x + numW, itemW, 'Item'),
    head(whoX, whoW, 'Lead'),
    head(pillX, pillW, 'Needs'),
    head(x + w - minW, minW, 'Min', true),
    ...MEETING.items.flatMap(([item, initials, who, need, minutes], i) => {
      const ry = top + i * rowH;
      return [
        hairline(k, x, ry, w),
        muted(rowText(k, x, ry, numW, rowH, String(i + 1), units, { textBold: true })),
        rowText(k, x + numW, ry, itemW, rowH, item, units, { textBold: true }),
        k.shape('circle', whoX, ry + (rowH - disc) / 2, disc, disc, {
          label: initials,
          colorPreset: 'soft',
          strokeColor: undefined,
          textBold: true,
          textSize: labelPx(k, 2),
        }),
        rowText(k, whoX + disc + u * 2, ry, whoW - disc - u * 2, rowH, who, units * 0.9),
        tagPill(k, toneOf(need), pillX, ry + (rowH - u * 6) / 2, pillW, u * 6, need),
        muted(
          rowText(k, x + w - minW, ry, minW, rowH, String(minutes), units, {
            textBold: true,
            textAlignX: 'right',
          }),
        ),
      ];
    }),
  ];
}

/** Before you come: a quiet kicker over what to read or bring. */
function beforeYouCome(k: Kit, x: number, y: number, w: number, units = 3.1): Element[] {
  return [
    kicker(k, x, y, w, 'Before you come'),
    k.text(x, y + k.u * 5, w, k.u * 9, MEETING.before, type(k, units)),
  ];
}

/** Meeting Agenda: a header line, the meeting's purpose set large, when, where and who chairs, where the time goes,
 *  the items with their leads, needs and minutes, and what to read before. */
export function meetingAgenda(k: Kit): Element[] {
  const { width: W, height: H } = k.box;
  const { u } = k;
  const shape = shapeOf(k);
  const top = header(k, ...MEETING.header);
  const n = MEETING.items.length;
  if (shape === 'wide') {
    // The purpose, facts and pre-read down the left; where the time goes and the items down the right.
    const colW = W * 0.34;
    const rx = W * 0.4;
    const tableTop = u * 30;
    return [
      ...top,
      ...MEETING.facts.flatMap(([label, value], i) =>
        labelledFact(k, 0, u * 46 + i * u * 12.5, colW, label, value),
      ),
      display(k, 0, u * 12, colW, u * 30, MEETING.purpose, 6.4),
      ...beforeYouCome(k, rx, H - u * 14, W - rx, 3),
      ...timeBar(k, rx, u * 11, W - rx, u * 7),
      ...itemRows(k, rx, tableTop, W - rx, (H - u * 18 - tableTop - u * 6) / n, 3),
    ];
  }
  if (shape === 'square') {
    // Every part but the pre-read, closer: the same slots as a tall page's, so words written for one fit the other.
    const tableTop = u * 58;
    return [
      ...top,
      ...facts(k, 0, u * 31, W, MEETING.facts, 2.9),
      display(k, 0, u * 11, W, u * 14, MEETING.purpose, 5.6),
      ...timeBar(k, 0, u * 44, W, u * 5),
      ...itemRows(k, 0, tableTop, W, (H - tableTop - u * 6) / n, 2.7),
    ];
  }
  // Tall: a shorter page (US Letter, a 4:5 post) sets the purpose a step smaller and the parts closer.
  const roomy = H / u >= 140;
  const tableTop = roomy ? u * 73 : u * 61;
  const rowH = Math.min(u * 13, (H - u * 17 - tableTop - u * 6) / n);
  return [
    ...top,
    // The facts are built before the purpose, so the line after it (an agent's subtitle) is not the first fact's label.
    ...facts(k, 0, u * (roomy ? 40 : 34), W, MEETING.facts),
    display(k, 0, u * 11, W * 0.94, u * 20, MEETING.purpose, roomy ? 7.2 : 6.4),
    ...timeBar(k, 0, u * (roomy ? 55 : 46), W, u * (roomy ? 7 : 5)),
    ...itemRows(k, 0, tableTop, W, rowH, roomy ? 3.2 : 3),
    ...beforeYouCome(k, 0, H - u * 14, W),
  ];
}
