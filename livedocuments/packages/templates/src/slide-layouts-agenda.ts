// The Agenda slide layouts (docs/specs/007-editor/pages-mode.md "Slide layouts", Agenda; Work Tracker 1729): the
// slides that say what is coming, each built for one job (the running order, a day's timetable, a meeting's items,
// what the room will be able to do, a long deck's chapters, how a session's time is split, a programme over weeks)
// and led by one thing. Pure builders on the slide kit, in units of the slide's height, so a 16:9 slide (178 units
// wide) and a 4:3 one (133) both fit; display type steps down on the narrower slide. Colours are the theme's: the
// quieter ink is the theme's own at MUTED_INK, the accent a shape bound to the Bold preset, tints the Soft preset, so
// a theme change or a dark page re-inks every part. Sample words carry on the Intro story: Fieldwork's 2027 product
// summit and Maya Okafor's talk "Onboarding that sells itself".
import type { Element } from '@livedocuments/document';
import { kit, type Kit, type LayoutBox } from './page-layout-kit';
import {
  accentShape,
  columns,
  eyebrow,
  hairline,
  headerLine,
  labelPx,
  muted,
  slideType,
  tagPill,
} from './slide-layout-kit';
import type { LayoutCategoryId } from './layout-categories';

export type AgendaSlideLayoutId =
  | 'slide-agenda'
  | 'slide-schedule'
  | 'slide-meeting-agenda'
  | 'slide-objectives'
  | 'slide-contents'
  | 'slide-time-plan'
  | 'slide-programme';

// A tick's colour over the accent disc. Near white, not white: a view re-inks a colour equal to one its theme painted
// (a theme's white paper) on a dark page, which would sink the tick into its disc.
const ON_ACCENT = '#fbfcfd';
// A slide narrower than this many units (a 4:3 one) sets its display type a step smaller.
const NARROW_UNITS = 150;

const narrow = (k: Kit) => k.box.width / k.u < NARROW_UNITS;

/** Type `wide` units tall on a 16:9 slide, `narrow` on a 4:3 one. */
function sized(k: Kit, wide: number, small: number) {
  return slideType(k, narrow(k) ? small : wide);
}

/** A heading in bold display type held to the top of its box, so longer words wrap and then shrink to fit. */
function heading(
  k: Kit,
  x: number,
  y: number,
  w: number,
  h: number,
  label: string,
  wide: number,
  small: number,
): Element {
  return k.text(x, y, w, h, label, { ...sized(k, wide, small), textBold: true, textAlignY: 'top' });
}

/** A row's words set beside its fellows on one line: vertically centred in the row's band. */
function cell(
  k: Kit,
  x: number,
  y: number,
  w: number,
  h: number,
  label: string,
  units: number,
  extra: Partial<Extract<Element, { type: 'text' }>> = {},
): Element {
  return k.text(x, y, w, h, label, { ...slideType(k, units), textAlignY: 'middle', ...extra });
}

const PARTS = [
  ['01', 'Where we are', 'The numbers behind the problem', '4 min'],
  ['02', 'Win the first week', 'Setup in a day, not a month', '8 min'],
  ['03', 'Grow with the team', 'Invites that bring the next ten seats', '8 min'],
  ['04', 'What we need', 'Two hires and one quarter', '5 min'],
] as const;

/** Agenda: a title column on the left; the four parts down the right, each a number, name, line and minutes. */
export function agendaSlide(k: Kit): Element[] {
  const { width: W, height: H } = k.box;
  const { u } = k;
  const colW = W * 0.3;
  const x0 = W * 0.37;
  const numW = u * 11;
  const timeW = u * 13;
  const nameX = x0 + numW;
  const nameW = W - nameX - timeW - u * 2;
  const rowH = H / PARTS.length;
  return [
    muted(eyebrow(k, 0, 0, colW, 'AGENDA')),
    heading(k, 0, u * 8, colW, u * 44, "What we'll cover", 9, 7.4),
    muted(
      k.text(0, H - u * 11, colW, u * 11, '25 minutes, then questions.', {
        ...slideType(k, 3.3),
        textAlignY: 'bottom',
      }),
    ),
    ...PARTS.flatMap(([n, name, note, time], i) => {
      const y = i * rowH;
      return [
        hairline(k, x0, y, W - x0),
        muted(heading(k, x0, y + u * 3.5, numW, u * 8, n, 5.2, 4.6)),
        k.text(nameX, y + u * 3.5, nameW, u * 7, name, { ...sized(k, 4.4, 4), textBold: true }),
        muted(k.text(nameX, y + u * 11, nameW + timeW, rowH - u * 12, note, sized(k, 3.1, 2.9))),
        muted(
          k.text(W - timeW, y + u * 4, timeW, u * 6, time, {
            ...slideType(k, 3.2),
            textBold: true,
            textAlignX: 'right',
          }),
        ),
      ];
    }),
  ];
}

// A slot: its time, the session, who leads it and where; a break has no third part and is drawn quieter.
type Slot = readonly [time: string, session: string, who?: string];
const MORNING: readonly Slot[] = [
  ['09:00', 'Doors and coffee'],
  ['09:30', 'Onboarding that sells itself', 'Maya Okafor · Main hall'],
  ['10:15', 'Pricing for teams', 'Dev Kapoor · Main hall'],
  ['11:00', 'Customer panel', 'Three customers · Studio 2'],
];
const AFTERNOON: readonly Slot[] = [
  ['12:15', 'Lunch in the garden room'],
  ['13:15', 'Breakout workshops', 'Pick one of three · Floor 2'],
  ['15:00', 'Roadmap questions', 'Leadership team · Main hall'],
  ['16:00', 'Drinks on the roof terrace'],
];

/** Schedule: a header line and title, then Morning and Afternoon side by side, each four timed slots over hairlines. */
export function scheduleSlide(k: Kit): Element[] {
  const { width: W, height: H } = k.box;
  const { u } = k;
  const gap = u * 8;
  const top = u * 35;
  const timeW = u * (narrow(k) ? 12.5 : 14);
  const column = (x: number, w: number, label: string, slots: readonly Slot[]) => {
    const rowH = (H - top) / slots.length;
    return [
      muted(eyebrow(k, x, u * 26, w, label)),
      ...slots.flatMap(([time, session, who], i) => {
        const y = top + i * rowH;
        const sx = x + timeW;
        const sw = w - timeW;
        const parts = [
          hairline(k, x, y, w),
          k.text(x, y + u * 2.5, timeW, u * 6, time, { ...sized(k, 3.4, 3.1), textBold: true }),
          k.text(sx, y + u * 2.5, sw, u * 6, session, {
            ...sized(k, 3.4, 3.1),
            textBold: Boolean(who),
          }),
        ];
        if (who) parts.push(muted(k.text(sx, y + u * 8.5, sw, u * 5.5, who, sized(k, 2.8, 2.6))));
        // A break reads as one quiet line, so the sessions stand out.
        return who ? parts : parts.map((el) => (el.type === 'text' ? muted(el) : el));
      }),
    ];
  };
  const [am, pm] = columns(W, 2, gap);
  return [
    ...headerLine(k, 'FIELDWORK PRODUCT SUMMIT · LEEDS', 'THURSDAY 14 JANUARY'),
    heading(k, 0, u * 13, W * 0.8, u * 10, 'The day at a glance', 6.4, 5.6),
    ...column(am!.at, am!.size, 'MORNING', MORNING),
    ...column(pm!.at, pm!.size, 'AFTERNOON', AFTERNOON),
  ];
}

// An item: what it is, who leads it (initials and name, none for the room), what it needs and its minutes.
const ITEMS = [
  ['Onboarding bets: fund one', 'MO', 'Maya', 'DECIDE', '20 min'],
  ['Q1 hiring plan', 'DK', 'Dev', 'DISCUSS', '10 min'],
  ['December churn numbers', 'AL', 'Ana', 'UPDATE', '5 min'],
  ['Actions and owners', 'PR', 'Priya', 'AGREE', '10 min'],
] as const;
// Each row's pill: the decision solid in the accent, a discussion tinted, an update outlined.
const ITEM_TAGS = ['accent', 'tint', 'outline', 'tint'] as const;

/** Meeting Agenda: a header line and title over a table of items: item, lead, what it needs (a pill) and time. */
export function meetingAgendaSlide(k: Kit): Element[] {
  const { width: W, height: H } = k.box;
  const { u } = k;
  const numW = u * 6;
  const leadX = W * (narrow(k) ? 0.5 : 0.52);
  const needX = W * (narrow(k) ? 0.73 : 0.72);
  const timeW = u * 12;
  const pillW = Math.min(u * 21, W - timeW - needX - u * 2);
  const disc = u * 7.5;
  const top = u * 34;
  const rowH = (H - top) / ITEMS.length;
  const head = (x: number, w: number, label: string, right = false) =>
    muted(
      k.text(x, u * 27, w, u * 6, label, {
        ...slideType(k, 2.8),
        // Bold, as a table's header row is (and so never read as the title's subtitle).
        textBold: true,
        textAlignY: 'bottom',
        ...(right ? { textAlignX: 'right' as const } : {}),
      }),
    );
  return [
    ...headerLine(k, 'PRODUCT LEADERSHIP · MONDAY 18 JANUARY', '45 MINUTES'),
    heading(k, 0, u * 13, W * 0.8, u * 10, 'Monday product review', 6.4, 5.6),
    head(numW, leadX - numW, 'Item'),
    head(leadX, needX - leadX, 'Lead'),
    head(needX, pillW, 'Needs'),
    head(W - timeW, timeW, 'Time', true),
    ...ITEMS.flatMap(([item, initials, who, need, time], i) => {
      const y = top + i * rowH;
      return [
        hairline(k, 0, y, W),
        muted(cell(k, 0, y, numW, rowH, String(i + 1), 3.6, { textBold: true })),
        cell(k, numW, y, leadX - numW - u * 3, rowH, item, narrow(k) ? 3.3 : 3.7, {
          textBold: true,
        }),
        k.shape('circle', leadX, y + (rowH - disc) / 2, disc, disc, {
          label: initials,
          colorPreset: 'soft',
          strokeColor: undefined,
          textBold: true,
          textSize: labelPx(k, 2.5),
        }),
        cell(k, leadX + disc + u * 2.5, y, needX - leadX - disc - u * 4, rowH, who, 3.2),
        tagPill(k, ITEM_TAGS[i]!, needX, y + (rowH - u * 7) / 2, pillW, u * 7, need),
        muted(
          cell(k, W - timeW, y, timeW, rowH, time, 3.2, { textBold: true, textAlignX: 'right' }),
        ),
      ];
    }),
  ];
}

const OUTCOMES = [
  ['Spot where new customers stall', 'Read the setup funnel and find the step that loses them.'],
  ['Size what a fix is worth', 'Turn a week saved into seats kept, in your own numbers.'],
  ['Pitch a bet to leadership', 'One page, one number, one ask.'],
] as const;

/** Objectives: a lead-in set large on the left; three outcomes down the right, each a tick, the outcome and a line. */
export function objectivesSlide(k: Kit): Element[] {
  const { width: W, height: H } = k.box;
  const { u } = k;
  const x0 = W * 0.44;
  const d = u * 9;
  const tx = x0 + d + u * 5;
  const tw = W - tx;
  const rowH = H / OUTCOMES.length;
  const tick = d * 0.72;
  // A 4:3 slide's narrower column gives an outcome two lines; a 16:9 one keeps it to one.
  const tight = narrow(k);
  const noteAt = u * (tight ? 10.5 : 8.5);
  return [
    muted(eyebrow(k, 0, 0, x0 - u * 8, 'OBJECTIVES')),
    heading(
      k,
      0,
      u * 8,
      x0 - u * 8,
      H - u * 8,
      'By the end of this session you will be able to',
      7.6,
      6.2,
    ),
    ...OUTCOMES.flatMap(([outcome, note], i) => {
      const y = i * rowH + (i ? u * 5 : u * 1);
      return [
        ...(i ? [hairline(k, x0, i * rowH, W - x0)] : []),
        accentShape(k, 'circle', x0, y, d, d),
        k.shape('icon', x0 + (d - tick) / 2, y + (d - tick) / 2, tick, tick, {
          iconId: 'check',
          // A line icon is drawn in its stroke colour: near white (ON_ACCENT) over the accent disc.
          strokeColor: ON_ACCENT,
          iconWeight: 'bold',
        }),
        k.text(tx, y, tw, u * (tight ? 10 : 7), outcome, {
          ...sized(k, 4.6, 4.2),
          textBold: true,
          // On 4:3 an outcome of one line sits level with its tick's middle, close over its line; two fill the box.
          ...(tight ? { textAlignY: 'middle' as const } : {}),
        }),
        muted(k.text(tx, y + noteAt, tw, rowH - noteAt - u * 6, note, sized(k, 3.2, 3))),
      ];
    }),
  ];
}

const CHAPTERS = [
  ['01', 'Where we are', 'Setup takes 23 days; a third never finish'],
  ['02', 'Win the first week', 'Templates, a guide and a call on day one'],
  ['03', 'Grow with the team', 'Invites that bring the next ten seats'],
  ['04', 'Price for teams', 'Seats, not features, from March'],
  ['05', 'What we need', 'Two hires and one quarter'],
  ['06', 'Appendix', 'The data, the surveys and the sources'],
] as const;

/** Contents: the title set large with the deck named under it, and six chapters in two columns of three. On 4:3 the
 *  title and the deck's name sit across the top and the chapters take the full width. */
export function contentsSlide(k: Kit): Element[] {
  const { width: W, height: H } = k.box;
  const { u } = k;
  const tight = narrow(k);
  const deck = 'Onboarding that sells itself · Fieldwork strategy 2027';
  const left = tight ? 0 : W * 0.34;
  const top = tight ? u * 22 : 0;
  const rowH = (H - top) / 3;
  const cols = columns(W - left, 2, u * 6);
  return [
    tight
      ? heading(k, 0, 0, W * 0.5, u * 14, 'Contents', 11, 8.6)
      : heading(k, 0, 0, W * 0.3, u * 40, 'Contents', 11, 8.6),
    tight
      ? muted(
          k.text(W * 0.5, 0, W * 0.5, u * 11, deck, {
            ...slideType(k, 2.9),
            textAlignX: 'right',
            textAlignY: 'bottom',
          }),
        )
      : muted(
          k.text(0, H - u * 13, W * 0.26, u * 13, deck, {
            ...slideType(k, 3),
            textAlignY: 'bottom',
          }),
        ),
    ...CHAPTERS.flatMap(([n, name, line], i) => {
      const c = cols[Math.floor(i / 3)]!;
      const x = left + c.at;
      const y = top + (i % 3) * rowH;
      return [
        hairline(k, x, y, c.size),
        heading(k, x, y + u * 2.5, c.size, u * (tight ? 7 : 8), n, 5.6, 4.8),
        k.text(x, y + u * (tight ? 10 : 11), c.size, u * 6, name, {
          ...sized(k, 3.9, 3.6),
          textBold: true,
        }),
        muted(
          k.text(
            x,
            y + u * (tight ? 16 : 17.5),
            c.size,
            rowH - u * (tight ? 17 : 18.5),
            line,
            sized(k, 3, 2.8),
          ),
        ),
      ];
    }),
  ];
}

// Each block: its name, a line on what happens, its minutes and whether it leads (the longest, solid in the accent).
const BLOCKS = [
  ['Warm-up', 'Name one thing that slowed your own setup', 15],
  ['Map the journey', 'Sign-up to first invite, every step on the wall', 40],
  ['Sketch fixes', 'Each pair draws two', 20],
  ['Vote and wrap', 'Three dots each; owners for the top two', 15],
] as const;
const TOTAL_MINUTES = BLOCKS.reduce((sum, [, , m]) => sum + m, 0);

/** Time Plan: a header line and title, then one bar of blocks as wide as their minutes, each named under it. */
export function timePlanSlide(k: Kit): Element[] {
  const { width: W, height: H } = k.box;
  const { u } = k;
  const gap = u * 1.5;
  // On 16:9 the bar takes more of the slide's height, so the names and lines under it reach the foot.
  const barY = u * (narrow(k) ? 38 : 40);
  const barH = u * (narrow(k) ? 22 : 30);
  const span = W - gap * (BLOCKS.length - 1);
  const longest = Math.max(...BLOCKS.map(([, , m]) => m));
  const nameY = barY + barH + u * 5;
  const nameH = u * (narrow(k) ? 10 : 6);
  let x = 0;
  return [
    ...headerLine(k, 'DESIGN SPRINT KICK-OFF · STUDIO 2', `${TOTAL_MINUTES} MINUTES`),
    heading(k, 0, u * 13, W * 0.86, u * 18, 'Where the ninety minutes go', 6.4, 5.6),
    ...BLOCKS.flatMap(([name, note, minutes]) => {
      const w = (span * minutes) / TOTAL_MINUTES;
      const at = x;
      x += w + gap;
      return [
        tagPill(k, minutes === longest ? 'accent' : 'tint', at, barY, w, barH, `${minutes} min`, {
          borderRadius: 'md',
          textSize: labelPx(k, 4),
        }),
        k.text(at, nameY, w, nameH, name, { ...sized(k, 3.9, 3.2), textBold: true }),
        muted(
          k.text(at, nameY + nameH + u * 1, w, H - nameY - nameH - u * 1, note, sized(k, 3.3, 2.8)),
        ),
      ];
    }),
  ];
}

const WEEKS = [
  [
    'WEEK 1',
    '11 to 15 January',
    'Get set up',
    ['Workspace and roles', 'Import your projects', 'Your first template'],
  ],
  [
    'WEEK 2',
    '18 to 22 January',
    'Work as a team',
    ['Invite your team', 'Reviews and approvals', 'Live on a project'],
  ],
  [
    'WEEK 3',
    '25 to 29 January',
    'Run it yourselves',
    ['Reports leadership reads', 'Your admin checklist', 'Graduation call'],
  ],
] as const;

/** Programme: an eyebrow and title over three columns, each a week pill, its dates, its theme and three sessions. */
export function programmeSlide(k: Kit): Element[] {
  const { width: W, height: H } = k.box;
  const { u } = k;
  const top = u * 28;
  const sessionsTop = top + u * 28;
  const rowH = (H - sessionsTop) / 3;
  return [
    muted(eyebrow(k, 0, 0, W * 0.8, 'FIELDWORK ONBOARDING ACADEMY')),
    heading(k, 0, u * 7, W * 0.9, u * 15, 'Three weeks from sign-up to self-serve', 6.4, 5.4),
    ...columns(W, WEEKS.length, u * 6).flatMap(({ at, size }, i) => {
      const [week, dates, theme, sessions] = WEEKS[i]!;
      return [
        tagPill(k, 'accent', at, top, Math.min(size, u * 18), u * 6.5, week),
        muted(k.text(at, top + u * 8.5, size, u * 5.5, dates, sized(k, 3, 2.8))),
        heading(k, at, top + u * 16, size, u * 12, theme, 5, 4.4),
        ...sessions.flatMap((session, j) => {
          const y = sessionsTop + j * rowH;
          return [hairline(k, at, y, size), cell(k, at, y, size, rowH, session, 3.4)];
        }),
      ];
    }),
  ];
}

type AgendaLayout = {
  id: AgendaSlideLayoutId;
  category: LayoutCategoryId;
  label: string;
  description: string;
  whenToUse: string;
  build: (box: LayoutBox) => Element[];
};

const agenda = (
  id: AgendaSlideLayoutId,
  label: string,
  description: string,
  whenToUse: string,
  build: (k: Kit) => Element[],
): AgendaLayout => ({
  id,
  category: 'agenda',
  label,
  description,
  whenToUse,
  build: (b) => build(kit(b)),
});

// Each description says what the layout is, its whenToUse when to reach for it, when not to, and what to fill in.
export const AGENDA_SLIDE_LAYOUTS: readonly AgendaLayout[] = [
  agenda(
    'slide-agenda',
    'Agenda',
    'A title column and four parts down the right, each a number, its name, a line on what it covers and its minutes',
    "The running order of a talk or meeting in four parts. Not for clock times (Schedule), items with owners (Meeting Agenda) or a long deck's chapters (Contents). Fill the title (under 5 words), the total time as subtitle, and per part its number, name, a line on what it covers and its minutes.",
    agendaSlide,
  ),
  agenda(
    'slide-schedule',
    'Schedule',
    'The day in two columns, Morning and Afternoon, each four timed slots: the session, who leads it and where; breaks quieter',
    'The timetable of one day or event with clock times. Not for several days or weeks (Programme) or untimed parts (Agenda). Fill the header (event, day), the title and eight slots, each a time (09:30), a session and who and where; the first of each column and the last are breaks, with no who.',
    scheduleSlide,
  ),
  agenda(
    'slide-meeting-agenda',
    'Meeting Agenda',
    'A table of four meeting items: the item, who leads it, what it needs (Decide, Discuss, Update) as a pill and its minutes',
    "A working meeting's items, each with an owner and an outcome. Not for a talk (Agenda) or only the goal (Why We're Here). Put the decision first: its pill is solid. Fill the header (team and date, length), the title and four items: item (under 6 words), lead's initials and name, need (one word), minutes.",
    meetingAgendaSlide,
  ),
  agenda(
    'slide-objectives',
    'Objectives',
    'A lead-in set large on the left; three outcomes down the right, each a tick, the outcome and a line on what it means',
    'What the room will be able to do by the end of a course, workshop or training. Not for the running order (Agenda). Fill the lead-in as the title (By the end of this session you will be able to), then three outcomes, each a verb first (under 7 words), and a line on what each means.',
    objectivesSlide,
  ),
  agenda(
    'slide-contents',
    'Contents',
    'The word Contents and the deck named under it; six chapters in two columns, each a number, its name and a line',
    "The chapters of a long deck or report that is read as well as presented. Not for a talk's timed parts (Agenda). Fill the title (Contents), the deck's name as subtitle, then six chapters, each a number (01), name (under 5 words) and a line on what it covers.",
    contentsSlide,
  ),
  agenda(
    'slide-time-plan',
    'Time Plan',
    'One bar across the slide of four blocks as wide as their minutes, the longest in the accent, each named under it',
    "How a session's time is split, when the proportions matter. Not for a list of parts (Agenda) or clock times (Schedule). Blocks are drawn 15, 40, 20 and 15 of 90 minutes; resize them for another split. Fill the header (session, total), the title, and per block its minutes, name (under 4 words) and a line.",
    timePlanSlide,
  ),
  agenda(
    'slide-programme',
    'Programme',
    'Three columns of weeks or days: each a pill, its dates, its theme set large and three sessions over hairlines',
    "A programme over days or weeks: a course, onboarding or launch plan. Not for one day's hours (Schedule) or dated milestones (Timeline). Fill the eyebrow, the title (under 8 words), then for each of three weeks or days its label (WEEK 1), dates, theme (under 4 words) and three sessions.",
    programmeSlide,
  ),
];
