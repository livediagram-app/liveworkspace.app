// The rest of the Agenda infographic layouts (Work Tracker 1740, page-layouts-set-agenda.ts has the running order,
// contents and meeting agenda): what a session leaves people able to do, a course week by week, a newsletter's issue
// and a conference's rooms, and the catalogue entries for all seven.
import { createTable, type Element, type TableElement } from '@livedocuments/document';
import { kit, type Kit, type LayoutBox } from './page-layout-kit';
import type { PageLayout } from './page-layouts';
import { agendaDay, contentsPage, meetingAgenda, railLine } from './page-layouts-set-agenda';
import {
  accentShape,
  accentTick,
  hairline,
  labelPx,
  labelledFact,
  muted,
} from './slide-layout-kit';
import { bold, display, facts, header, kicker, lead, shapeOf, type } from './page-layout-tall-kit';

export type AgendaSetLayoutId =
  | 'contents'
  | 'meeting-agenda'
  | 'objectives'
  | 'course-outline'
  | 'in-this-issue'
  | 'event-schedule';

// ---------- Objectives: what a workshop or course will leave people able to do.

export const OBJECTIVES = {
  eyebrow: 'Workshop · Onboarding that sells itself',
  leadIn: 'By the end of this workshop you will be able to',
  outcomes: [
    [
      'Spot where new customers stall',
      'Read your setup funnel and find the one step that loses the most people.',
    ],
    ['Size what a fix is worth', 'Turn a week saved into seats kept, in your own numbers.'],
    ['Pitch one bet to your leaders', 'One page, one number and one ask, ready for Monday.'],
  ] as const,
  facts: [
    ['For', 'Product teams'],
    ['Bring', 'Sign-up numbers'],
    ['Length', '90 minutes'],
  ] as const,
};

/** The outcomes down a column, hairlines between: an accent tick, the outcome in bold and a quiet line on it. */
function outcomeRows(
  k: Kit,
  x: number,
  y: number,
  w: number,
  rowH: number,
  units: number,
): Element[] {
  const { u } = k;
  const d = u * units * 2;
  const tx = x + d + u * 4;
  const tw = w - d - u * 4;
  const outcomeH = u * units * 1.6;
  return OBJECTIVES.outcomes.flatMap(([outcome, line], i) => {
    const ry = y + i * rowH;
    const pad = i ? u * 4 : 0;
    return [
      ...(i ? [hairline(k, x, ry, w)] : []),
      ...accentTick(k, x, ry + pad, d, 0.62),
      k.text(tx, ry + pad, tw, outcomeH, outcome, bold(k, units)),
      muted(k.text(tx, ry + pad + outcomeH, tw, rowH - pad - outcomeH, line, type(k, units * 0.7))),
    ];
  });
}

/** Objectives: an eyebrow, the lead-in set large, three outcomes each under an accent tick, and who it is for, what
 *  to bring and how long as labelled facts. */
export function objectivesPage(k: Kit): Element[] {
  const { width: W, height: H } = k.box;
  const { u } = k;
  const shape = shapeOf(k);
  const n = OBJECTIVES.outcomes.length;
  if (shape === 'wide') {
    // The lead-in and facts down the left; the outcomes down the right.
    const colW = W * 0.42;
    const rx = W * 0.48;
    return [
      kicker(k, 0, 0, W, OBJECTIVES.eyebrow),
      // The facts close under the lead-in (its box four lines), not at the foot.
      display(k, 0, u * 8, colW, u * 38, OBJECTIVES.leadIn, 7.6),
      ...OBJECTIVES.facts.flatMap(([label, value], i) =>
        labelledFact(k, 0, u * 50 + i * u * 12, colW, label, value),
      ),
      ...outcomeRows(k, rx, u * 9, W - rx, (H - u * 9) / n, 3.6),
    ];
  }
  const tall = shape === 'tall';
  const rowsTop = tall ? u * 52 : u * 36;
  const rowH = Math.min(u * 30, (H - u * 16 - rowsTop) / n);
  return [
    kicker(k, 0, 0, W, OBJECTIVES.eyebrow),
    display(
      k,
      0,
      u * 8,
      W * (tall ? 0.94 : 0.9),
      u * (tall ? 38 : 24),
      OBJECTIVES.leadIn,
      tall ? 9.5 : 6,
    ),
    ...outcomeRows(k, 0, rowsTop, W, rowH, tall ? 4.4 : 3.6),
    ...facts(k, 0, H - u * 10, W, OBJECTIVES.facts, tall ? 3.1 : 2.9),
  ];
}

// ---------- Course Outline: a course or programme week by week.

export const COURSE = {
  header: ['Fieldwork Academy · Evening course', 'Starts 2 February'] as const,
  title: 'Product research in six weeks',
  lead: 'Tuesday evenings online. Each week ends with something you can use at work the next day.',
  weeks: [
    ['Ask better questions', 'Turn a hunch into three questions worth testing'],
    ['Find the right people', 'A screener and five interviews in the diary'],
    ['Run the interview', 'Your first recorded session, with notes'],
    ['Make sense of it', 'An affinity map of everything you heard'],
    ['Test the idea', 'A clickable prototype in front of five users'],
    ['Share what you learnt', 'A ten-minute readout for your team'],
  ] as const,
  facts: [
    ['Length', '6 weeks, 12 hours'],
    ['Format', 'Live online'],
    ['Cost', '£240'],
  ] as const,
};

/** The weeks down a rail: each a numbered disc (tinted, the last week's in the accent: where the course lands), the
 *  week's theme in bold and what you make that week, quieter. */
function weekRail(k: Kit, x: number, y: number, w: number, rowH: number, units: number): Element[] {
  const { u } = k;
  const d = u * units * 2.1;
  const tx = x + d + u * 4;
  const tw = w - d - u * 4;
  const nameH = u * units * 1.4;
  const last = COURSE.weeks.length - 1;
  return [
    railLine(k, x + d / 2, y + d / 2, rowH * last),
    ...COURSE.weeks.flatMap(([name, line], i) => {
      const ry = y + i * rowH;
      const words = { label: String(i + 1), textBold: true, textSize: labelPx(k, units * 0.9) };
      return [
        i === last
          ? accentShape(k, 'circle', x, ry, d, d, words)
          : k.shape('circle', x, ry, d, d, {
              ...words,
              colorPreset: 'soft',
              strokeColor: undefined,
            }),
        k.text(tx, ry, tw, nameH, name, bold(k, units)),
        muted(
          k.text(tx, ry + nameH, tw, Math.max(u * 4, rowH - nameH), line, type(k, units * 0.8)),
        ),
      ];
    }),
  ];
}

/** Course Outline: a header line, the course set large with a lead, its weeks down a rail and length, format and cost
 *  at the foot. */
export function courseOutline(k: Kit): Element[] {
  const { width: W, height: H } = k.box;
  const { u } = k;
  const shape = shapeOf(k);
  const top = header(k, ...COURSE.header);
  const n = COURSE.weeks.length;
  if (shape === 'wide') {
    const colW = W * 0.36;
    const rx = W * 0.43;
    const railTop = u * 12;
    return [
      ...top,
      // Stacked close, as the Agenda's: a two-line title, the lead, then the facts.
      display(k, 0, u * 12, colW, u * 18, COURSE.title, 6.6),
      lead(k, 0, u * 32, colW, u * 16, COURSE.lead, 3.1),
      ...COURSE.facts.flatMap(([label, value], i) =>
        labelledFact(k, 0, u * 52 + i * u * 12, colW, label, value),
      ),
      ...weekRail(k, rx, railTop, W - rx, (H - railTop) / n, 3.3),
    ];
  }
  if (shape === 'square') {
    const railTop = u * 31;
    const rowH = (H - u * 15 - railTop) / n;
    return [
      ...top,
      display(k, 0, u * 11, W, u * 9, COURSE.title, 5.8),
      lead(k, 0, u * 20.5, W * 0.9, u * 8, COURSE.lead, 2.8),
      ...weekRail(k, 0, railTop, W, rowH, 3),
      ...facts(k, 0, H - u * 10, W, COURSE.facts, 2.9),
    ];
  }
  const roomy = H / u >= 140;
  const railTop = roomy ? u * 52 : u * 45;
  const rowH = Math.min(u * 18, (H - u * 17 - railTop) / n);
  return [
    ...top,
    display(k, 0, u * 11, W * 0.92, u * 22, COURSE.title, roomy ? 8.6 : 7.4),
    lead(k, 0, u * (roomy ? 34 : 31), W * 0.88, u * 12, COURSE.lead, roomy ? 3.3 : 3.1),
    ...weekRail(k, 0, railTop, W, rowH, Math.min(3.6, (rowH / u - 1) / 2.6)),
    ...facts(k, 0, H - u * 10, W, COURSE.facts),
  ];
}

// ---------- In This Issue: a newsletter's or magazine's contents, led by its cover story.

export const ISSUE = {
  header: ['The Harbour · Staff newsletter', 'Issue 14 · March 2027'] as const,
  cover: {
    kicker: 'Cover story · page 4',
    headline: 'The night shift that rebuilt our warehouse',
    standfirst: 'Forty people, nine weekends and not one late order. Here is how they did it.',
  },
  stories: [
    ['6', 'People', 'Meet the twelve new starters in Leeds'],
    ['9', 'Numbers', 'Our quarter in five charts'],
    ['12', 'Ideas', 'Three of your suggestions we are trying'],
    ['15', 'Diary', 'The summer party: save the date'],
  ] as const,
};

/** The other stories, under "Also in this issue": each a hairline, its page set large, its section in tracked
 *  capitals and its headline in bold. */
function storyRows(
  k: Kit,
  x: number,
  y: number,
  w: number,
  rowH: number,
  units: number,
): Element[] {
  const { u } = k;
  const pageW = u * units * 4;
  const tx = x + pageW;
  const tw = w - pageW;
  return [
    kicker(k, x, y, w, 'Also in this issue'),
    ...ISSUE.stories.flatMap(([page, section, headline], i) => {
      const ry = y + u * 6 + i * rowH;
      return [
        hairline(k, x, ry, w),
        k.text(x, ry + u * 1.5, pageW, u * units * 2, page, bold(k, units * 1.6)),
        kicker(k, tx, ry + u * 1.5, tw, section),
        k.text(tx, ry + u * 6, tw, rowH - u * 6.5, headline, bold(k, units)),
      ];
    }),
  ];
}

/** The cover story: its kicker, its headline set large and a quiet standfirst. */
function coverStory(
  k: Kit,
  x: number,
  y: number,
  w: number,
  units: number,
  standH: number,
  lines = 2,
  standUnits = 3.2,
) {
  const { u } = k;
  const headH = u * units * (lines * 1.2 + 0.1);
  return [
    kicker(k, x, y, w, ISSUE.cover.kicker),
    display(k, x, y + u * 6, w, headH, ISSUE.cover.headline, units),
    lead(k, x, y + u * 7 + headH, w, standH, ISSUE.cover.standfirst, standUnits),
  ];
}

/** In This Issue: a header line, the cover story's picture, kicker, headline and standfirst, and the other stories
 *  with their pages. */
export function inThisIssue(k: Kit): Element[] {
  const { width: W, height: H } = k.box;
  const { u } = k;
  const shape = shapeOf(k);
  const top = header(k, ...ISSUE.header);
  const n = ISSUE.stories.length;
  // A page not much taller than a 4:5 post sets the cover story beside the list; stacked, its picture would be a sliver.
  if (shape !== 'tall' || H / u < 140) {
    // Square, a post or wide: the cover story down the left, the other stories down the right.
    const wide = shape === 'wide';
    const colW = W * (wide ? 0.5 : 0.52);
    const rx = colW + u * (wide ? 8 : 5);
    // The picture takes what the cover story's words leave, so they end at the foot with the list.
    const picH = wide ? u * 44 : H - u * 53;
    const listTop = u * 11;
    return [
      ...top,
      k.image(0, u * 11, colW, picH),
      ...(wide
        ? coverStory(k, 0, u * 14 + picH, colW, 5.6, u * 12, 2, 3)
        : coverStory(k, 0, u * 14 + picH, colW, 4.4, u * 12, 2, 2.8)),
      // Headlines a step smaller on a square, so each takes two lines and the rows read even.
      ...storyRows(k, rx, listTop, W - rx, (H - listTop - u * 6) / n, wide ? 3.3 : 2.9),
    ];
  }
  // Tall, laid from the foot up: the stories, then the cover story, the picture filling what is left above.
  const rowH = u * 11.5;
  const listTop = H - u * 6 - rowH * n;
  const units = 6.8;
  const coverTop = listTop - u * 7 - (u * 7 + u * units * 2.5 + u * 10);
  // (2.5 units: the headline's two lines, as coverStory sizes them.)
  return [
    ...top,
    k.image(0, u * 11, W, coverTop - u * 15),
    ...coverStory(k, 0, coverTop, W * 0.94, units, u * 10),
    ...storyRows(k, 0, listTop, W, rowH, 3.4),
  ];
}

// ---------- Conference Schedule: a day's sessions room by room, in a table an author edits.

export const SCHEDULE = {
  header: ['Fieldwork Summit 2027 · Day 2', 'Friday 15 January'] as const,
  title: 'Pick your sessions',
  lead: 'Three rooms, one programme. Talks in the main hall are recorded.',
  rows: [
    ['Time', 'Main hall', 'Studio 2', 'Workshop room'],
    ['09:30', 'Designing for trust', 'Office hours with the speakers', 'Map your first week'],
    ['10:30', 'Pricing that grows with teams', 'Accessibility in practice', 'Write a screener'],
    ['11:30', 'The churn nobody measures', 'Live teardown: three sign-ups', 'Prototype in an hour'],
    ['13:30', 'Building a research habit', 'Founders on hiring', 'Test your pricing page'],
    ['14:30', 'Closing panel: what lasts', 'Portfolio reviews', 'Run a design critique'],
  ] as const,
  facts: [
    ['Lunch', '12:30, garden room'],
    ['Workshops', 'Ticket at the desk'],
    ['Wifi', 'Fieldwork-guest'],
  ] as const,
};
// The room the day's big talks are in: its column picked out in a soft wash.
const MAIN_ROOM = 1;

/** The sessions as a table filling a box: the times down the left in bold, a room to each column under a quiet
 *  header row, a hairline between rows and no frame (tableRules 'rows'), the main room's column washed. */
function scheduleTable(k: Kit, y: number, h: number, units: number): TableElement {
  const { width: W } = k.box;
  const { u } = k;
  const rows = SCHEDULE.rows;
  return {
    ...createTable(0, 0),
    x: Math.round(k.box.x),
    y: Math.round(k.box.y + y),
    width: Math.round(W),
    height: Math.round(h),
    cells: rows.map((r) => [...r]),
    colWidths: [Math.round(u * units * 5.2), null, null, null],
    headerRow: true,
    headerColumn: false,
    headerFill: 'transparent',
    tableRules: 'rows',
    padding: 'md',
    zebra: false,
    textSize: labelPx(k, units),
    cellStyles: rows.map((r, ri) =>
      r.map((_, c) => ({
        alignX: 'left' as const,
        ...(ri === 0 ? { textSize: labelPx(k, units * 0.86), bold: true } : {}),
        ...(ri > 0 && c === 0 ? { bold: true } : {}),
      })),
    ),
    highlightColumn: MAIN_ROOM,
  };
}

/** The schedule's table over a soft panel down the main room's column: the table's own wash is a tenth of its rule
 *  colour, too faint to read on a dark page, and the panel is the soft box the keynote's row sits on. */
function scheduleWithMainRoom(k: Kit, y: number, h: number, units: number): Element[] {
  const table = scheduleTable(k, y, h, units);
  const timeW = table.colWidths?.[0] ?? 0;
  const colW = (table.width - timeW) / (SCHEDULE.rows[0].length - 1);
  // A plain box, softened at build like the keynote's panel (softenLayoutBoxes).
  const panel = k.shape('square', timeW + colW * (MAIN_ROOM - 1), y, colW, table.height, {
    label: '',
  });
  return [panel, table];
}

/** Conference Schedule: a header line, the title and a lead, the day's sessions as a table of rooms and times, and
 *  lunch, workshops and wifi as labelled facts at the foot. */
export function eventSchedule(k: Kit): Element[] {
  const { width: W, height: H } = k.box;
  const { u } = k;
  const shape = shapeOf(k);
  const top = header(k, ...SCHEDULE.header);
  const foot = facts(k, 0, H - u * 10, W, SCHEDULE.facts, shape === 'tall' ? 3.1 : 2.9);
  if (shape !== 'tall') {
    // Square or wide: the title with the lead beside it, the table across the page.
    const wide = shape === 'wide';
    const tableTop = wide ? u * 24 : u * 27;
    return [
      ...top,
      display(k, 0, u * 11, W * 0.5, u * 12, SCHEDULE.title, wide ? 6.4 : 5.6),
      lead(k, W * 0.54, u * 12, W * 0.46, u * 12, SCHEDULE.lead, 2.9),
      ...scheduleWithMainRoom(k, tableTop, H - u * 17 - tableTop, wide ? 2.6 : 2.7),
      ...foot,
    ];
  }
  const roomy = H / u >= 140;
  const tableTop = roomy ? u * 40 : u * 35;
  return [
    ...top,
    display(k, 0, u * 11, W, u * 12, SCHEDULE.title, roomy ? 9 : 7.6),
    lead(k, 0, u * (roomy ? 25 : 23), W * 0.86, u * 10, SCHEDULE.lead, 3.3),
    ...scheduleWithMainRoom(k, tableTop, Math.min(u * 100, H - u * 18 - tableTop), 2.8),
    ...foot,
  ];
}

// The Agenda infographic layouts. Agenda and Contents keep their ids, rebuilt here; each says what it is, when to reach
// for it, when not to and what to fill in.
export const AGENDA_SET_LAYOUTS: readonly PageLayout[] = [
  {
    id: 'agenda',
    category: 'agenda',
    label: 'Agenda',
    description: "A day's running order down a time rail, the keynote marked",
    whenToUse:
      "A day's timed running order. Not rooms (Schedule). Fill title, lead, 8 slots: time, session, who.",
    build: (b: LayoutBox) => agendaDay(kit(b)),
  },
  {
    id: 'contents',
    category: 'agenda',
    label: 'Contents',
    description: "A report's six chapters with pages, one marked to start with",
    whenToUse:
      "A report's chapters. Not a newsletter. Fill lead, 6 chapters: number, name, line, page.",
    build: (b: LayoutBox) => contentsPage(kit(b)),
  },
  {
    id: 'meeting-agenda',
    category: 'agenda',
    label: 'Meeting Agenda',
    description: "A meeting's purpose, its items with leads and needs, its time",
    whenToUse:
      'A working meeting. Not an event. Fill purpose, when, where, chair, 5 items: lead, need, min.',
    build: (b: LayoutBox) => meetingAgenda(kit(b)),
  },
  {
    id: 'objectives',
    category: 'agenda',
    label: 'Objectives',
    description: 'What a session leaves people able to do: three ticked outcomes',
    whenToUse:
      'What training teaches. Not timings. Fill lead-in, 3 outcomes (verb first) with a line.',
    build: (b: LayoutBox) => objectivesPage(kit(b)),
  },
  {
    id: 'course-outline',
    category: 'agenda',
    label: 'Course Outline',
    description: 'A course week by week down a rail, and its length and cost',
    whenToUse: 'A course over weeks. Not one day. Fill title, lead, 6 weeks: theme, what you make.',
    build: (b: LayoutBox) => courseOutline(kit(b)),
  },
  {
    id: 'in-this-issue',
    category: 'agenda',
    label: 'In This Issue',
    description: "A newsletter's cover story with its picture, and four more",
    whenToUse:
      "A newsletter's contents. Not a report. Fill cover story, 4 stories: page, section, headline.",
    build: (b: LayoutBox) => inThisIssue(kit(b)),
  },
  {
    id: 'event-schedule',
    category: 'agenda',
    label: 'Conference Schedule',
    description: 'A day of sessions in a table of rooms and times',
    whenToUse:
      'Talks in rooms at once. Not one track. Fill title, lead, table (times down, rooms across).',
    build: (b: LayoutBox) => eventSchedule(kit(b)),
  },
];
