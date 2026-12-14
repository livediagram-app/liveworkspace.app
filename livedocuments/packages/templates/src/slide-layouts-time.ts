// The Time slide layouts (docs/specs/007-editor/pages-mode.md "Slide layouts", Time; Work Tracker 1735): the slides
// that show when things happen, each built for one job (a roadmap across quarters, a history, a plan in horizons, a
// dated project plan, a countdown, key dates, a project's phases), each headline saying what the dates mean. Pure
// builders on the slide kit, in units of the slide's height, so a 16:9 slide (178 units wide) and a 4:3 one (133) both
// fit; display type steps down on the narrower slide. Every date, span and figure is something an author edits: dates
// are text, a span a bar they drag or stretch, how far a workstream has got a progress bar's own figure. Today's marker
// is the kit's slate line and pill, a milestone the kit's diamond. The sample words follow Fieldwork, the inspection app,
// through 2027.
import type { Element, ShapeElement } from '@livedocuments/document';
import { kit, type Kit, type LayoutBox } from './page-layout-kit';
import {
  accentShape,
  card,
  columns,
  display,
  displayTitle,
  eyebrow,
  hairline,
  labelPx,
  markerLine,
  markerPill,
  milestoneDiamond,
  muted,
  narrowSlide,
  ON_ACCENT,
  outlined,
  slideType,
  tagPill,
  uprightHairline,
} from './slide-layout-kit';
import type { LayoutCategoryId } from './layout-categories';

export type TimeSlideLayoutId =
  | 'slide-roadmap-lanes'
  | 'slide-milestone-story'
  | 'slide-horizons'
  | 'slide-gantt-plan'
  | 'slide-countdown'
  | 'slide-key-dates'
  | 'slide-phase-band';

// ---------- The Time slides' parts

/** Type `wide` units tall on a 16:9 slide, `narrow` on a 4:3 one. */
function sized(k: Kit, wide: number, narrow: number) {
  return slideType(k, narrowSlide(k) ? narrow : wide);
}

/** An eyebrow in the quieter ink over the headline, which says what the dates mean over up to two lines. */
function head(k: Kit, kicker: string, title: string, w = k.box.width * 0.8): Element[] {
  const { u } = k;
  return [
    muted(eyebrow(k, 0, 0, w, kicker)),
    displayTitle(k, 0, u * 7.5, w, u * 17, title, 6.4, 5.2),
  ];
}

/** How a piece of roadmap work is drawn: committed (solid accent), exploring (the dashed Outline preset) or shipped
 *  (a hairline outline, its words quieter). */
type WorkState = 'committed' | 'exploring' | 'shipped';

/** A bar of roadmap work, its words set on it bold at a label size, drawn by its state. */
function workBar(
  k: Kit,
  state: WorkState,
  x: number,
  y: number,
  w: number,
  h: number,
  label: string,
): ShapeElement {
  const words: Partial<ShapeElement> = {
    label,
    borderRadius: 'md',
    textBold: true,
    textSize: labelPx(k, 2.6),
  };
  if (state === 'committed')
    return accentShape(k, 'square', x, y, w, h, { ...words, strokeWidth: 'none' });
  // Exploring: the Outline preset's dashed accent edge over no fill of its own, so the page shows through (its paper
  // fill, and the Soft preset's shade, are near black on a dark page).
  if (state === 'exploring') {
    return k.shape('square', x, y, w, h, {
      ...words,
      colorPreset: 'outline',
      strokeColor: undefined,
      fillColor: 'transparent',
      strokeStyle: 'dashed',
      strokeWidth: 'medium',
    });
  }
  // Shipped: a grey outline at full strength, so its swatch in the key reads on a dark page too.
  return outlined(k, 'square', x, y, w, h, { ...words, strokeWidth: 'medium' });
}

// ---------- The layouts

const QUARTERS = [
  ['Q1', 'Jan to Mar'],
  ['Q2', 'Apr to Jun'],
  ['Q3', 'Jul to Sep'],
  ['Q4', 'Oct to Dec'],
] as const;

const LANES = [
  ['Field app', 'On site'],
  ['Reports', 'For clients'],
  ['Platform', 'Security'],
] as const;

// Each piece of work: its lane, where it starts and ends as a share of the year, its name and its state.
const WORK: readonly (readonly [number, number, number, string, WorkState])[] = [
  [0, 0, 0.3, 'Offline sync', 'shipped'],
  [0, 0.32, 0.62, 'Voice notes', 'committed'],
  [0, 0.65, 1, 'Photo checks', 'exploring'],
  [1, 0.12, 0.48, 'Branded reports', 'committed'],
  [1, 0.5, 0.8, 'Client portal', 'exploring'],
  [2, 0, 0.16, 'SSO', 'shipped'],
  [2, 0.18, 0.55, 'EU data residency', 'committed'],
  [2, 0.58, 0.92, 'Public API', 'committed'],
];

// Where today and the launch fall, as a share of the year.
const ROADMAP_TODAY = 0.31;
const ROADMAP_LAUNCH = 0.8;

/** Roadmap: an eyebrow and the headline, a key on the right; the quarters across over upright hairlines; three lanes
 *  between hairlines, each named on the left, its work as bars spanning their months drawn by their state; today's
 *  slate marker through the lanes, its pill at their foot; the launch as an accent diamond under the lanes. */
export function roadmapLanesSlide(k: Kit): Element[] {
  const { width: W } = k.box;
  const { u } = k;
  const narrow = narrowSlide(k);
  const keyW = u * 28;
  const lx = u * (narrow ? 26 : 32);
  const gw = W - lx;
  const qTop = u * 30;
  const top = u * 42;
  const bottom = u * 86;
  const lh = (bottom - top) / LANES.length;
  const barH = u * 8;
  const at = (share: number) => lx + share * gw;
  const els: Element[] = [
    ...head(k, 'ROADMAP 2027 · FIELDWORK', 'Three lanes, one launch in October', W - keyW - u * 6),
  ];
  QUARTERS.forEach(([q, months], i) => {
    const x = at(i / QUARTERS.length);
    const w = gw / QUARTERS.length - u * 3;
    els.push(
      k.text(x + u * 2, qTop, w, u * 5.4, q, { ...sized(k, 3.4, 3), textBold: true }),
      muted(k.text(x + u * 2, qTop + u * 5.6, w, u * 4.6, months, sized(k, 2.6, 2.3))),
    );
    if (i) els.push(uprightHairline(k, x, qTop, bottom - qTop));
  });
  LANES.forEach(([name, what], i) => {
    const y = top + i * lh;
    els.push(
      hairline(k, 0, y, W),
      // The lane's name over up to two lines, held to the foot of its box over what it covers.
      k.text(0, y + u * 0.6, lx - u * 3, u * 8.4, name, {
        ...sized(k, 3.2, 2.9),
        textBold: true,
        textAlignY: 'bottom',
      }),
      muted(k.text(0, y + u * 9.2, lx - u * 3, u * 4.8, what, sized(k, 2.5, 2.3))),
    );
  });
  // Today's line through the lanes (clear of the quarters' names) under the bars, so it never runs through their words;
  // its pill at the lanes' foot.
  const tx = at(ROADMAP_TODAY);
  // The launch's upright hairline goes under the bars too (clear of the quarters' names, like today's).
  const lxAt = at(ROADMAP_LAUNCH);
  els.push(
    hairline(k, 0, bottom, W),
    markerLine(k, tx, top - u * 2, bottom - top + u * 2),
    uprightHairline(k, lxAt, top - u * 2, bottom - top + u * 4),
  );
  for (const [lane, from, to, name, state] of WORK) {
    const y = top + lane * lh + (lh - barH) / 2;
    els.push(workBar(k, state, at(from) + u * 0.8, y, (to - from) * gw - u * 1.6, barH, name));
  }
  // The launch: its hairline (above) leads to an accent diamond under the lanes, named to its left.
  const nameW = u * 40;
  els.push(
    milestoneDiamond(k, lxAt, u * 93, u * 5, 'accent'),
    k.text(lxAt - u * 4 - nameW, u * 88, nameW, u * 5.4, 'Mid-market launch', {
      ...sized(k, 2.9, 2.6),
      textBold: true,
      textAlignX: 'right',
    }),
    muted(
      k.text(lxAt - u * 4 - nameW, u * 93.6, nameW, u * 5, '20 October', {
        ...sized(k, 2.6, 2.4),
        textAlignX: 'right',
      }),
    ),
  );
  els.push(markerPill(k, tx, u * 88, u * 14, u * 5, 'TODAY'));
  // The key, last so the headline's next text is the grid's (the key is never its subtitle): a swatch of each state
  // beside its name.
  (
    [
      ['committed', 'Committed'],
      ['exploring', 'Exploring'],
      ['shipped', 'Shipped'],
    ] as const
  ).forEach(([state, name], i) => {
    const y = u * (1 + i * 6.5);
    els.push(
      workBar(k, state, W - keyW, y + u * 0.9, u * 6, u * 3.6, ''),
      muted(
        k.text(W - keyW + u * 8, y, keyW - u * 8, u * 5.4, name, {
          ...sized(k, 2.6, 2.4),
          textAlignY: 'middle',
        }),
      ),
    );
  });
  return els;
}

const STORY = [
  ['2022', 'Two founders, one idea', 'A spare room in Leeds.'],
  ['2023', 'First council signs', 'Northgate files 400 reports.'],
  ['2024', 'Offline mode', 'Inspectors work in basements and on farms.'],
  ['2025', 'Series A', '£6m to build the team and the platform.'],
  ['2026', 'A thousand councils', 'Every UK nation, and the first in Ireland.'],
] as const;

/** Milestones: down the left an eyebrow, the headline and, over a hairline at the foot, a figure and what it counts;
 *  down the right five milestones on an upright rail of hairline segments between outlined rings, each its year, its
 *  name in bold and a line on it, the latest's year in full ink and its ring a solid accent disc. */
export function milestoneStorySlide(k: Kit): Element[] {
  const { width: W, height: H } = k.box;
  const { u } = k;
  const narrow = narrowSlide(k);
  const colW = W * (narrow ? 0.4 : 0.36);
  const x0 = colW + u * (narrow ? 8 : 11);
  const yearW = u * (narrow ? 14 : 15);
  const railX = x0 + yearW + u * 3;
  const textX = railX + u * 6;
  const w = W - textX;
  const rowH = H / STORY.length;
  const ring = u * 3.4;
  const last = STORY.length - 1;
  const footTop = u * 62;
  const els: Element[] = [
    muted(eyebrow(k, 0, 0, colW, 'OUR STORY')),
    displayTitle(k, 0, u * 7.5, colW, u * 34, 'From a spare room to a thousand councils', 6.4, 5.2),
    hairline(k, 0, footTop, colW),
    k.text(0, footTop + u * 3, colW, u * 13, '400,000', display(k, 9, 7.6)),
    muted(
      k.text(
        0,
        footTop + u * 17,
        colW,
        H - footTop - u * 17,
        'reports filed through Fieldwork in 2026',
        sized(k, 3, 2.7),
      ),
    ),
  ];
  STORY.forEach(([year, name, note], i) => {
    const y = i * rowH;
    const latest = i === last;
    const cy = y + u * 4.8;
    const d = latest ? u * 4.6 : ring;
    const yearText = k.text(x0, y + u * 1.6, yearW, u * 6.4, year, {
      ...sized(k, 4, 3.6),
      textBold: true,
    });
    els.push(
      latest ? yearText : muted(yearText),
      k.text(textX, y + u * 1.6, w, u * 6.4, name, { ...sized(k, 3.6, 3.2), textBold: true }),
      muted(k.text(textX, y + u * 8.2, w, rowH - u * 8.8, note, sized(k, 2.9, 2.6))),
      // The ring follows its words, so the name never reads as a bullet's (a circle before a line is a bullet's dot to
      // the text slots).
      latest
        ? accentShape(k, 'circle', railX - d / 2, cy - d / 2, d, d, { strokeWidth: 'none' })
        : outlined(k, 'circle', railX - d / 2, cy - d / 2, d, d, { strokeWidth: 'medium' }),
    );
    // The rail: a hairline segment from this ring down to the next, so it never runs through a ring.
    if (i < last) {
      const next = (i + 1) * rowH + u * 4.8 - (i + 1 === last ? u * 4.6 : ring) / 2;
      els.push(uprightHairline(k, railX - u * 0.09, cy + d / 2 + u * 1, next - cy - d / 2 - u * 2));
    }
  });
  return els;
}

const HORIZONS = [
  ['NOW', 'This quarter', ['Voice notes', 'PDF branding', 'EU data residency']],
  ['NEXT', 'Next quarter', ['Client portal', 'Public API', 'Photo tagging']],
  ['LATER', 'This year', ['AI photo checks', 'Contractor app', 'Welsh reports']],
] as const;

/** Now, Next, Later: an eyebrow and the headline; three columns, each a pill naming its horizon (Now solid, Next
 *  tinted, Later outlined) beside when it means, and three items in bold over hairlines; Now on a soft card, Later's
 *  items in the quieter ink, so certainty fades left to right. */
export function horizonsSlide(k: Kit): Element[] {
  const { width: W, height: H } = k.box;
  const { u } = k;
  const narrow = narrowSlide(k);
  const top = u * 33;
  const pad = u * 5;
  const pillW = u * (narrow ? 15 : 17);
  const pillH = u * 6;
  const itemsTop = top + pad + pillH + u * 11;
  const rowH = (H - itemsTop - pad) / 3;
  return [
    ...head(k, 'PRODUCT ROADMAP · NO FIXED DATES', 'Reports first, then the portal, then the AI'),
    ...columns(W, HORIZONS.length, u * 6).flatMap(({ at, size }, i) => {
      const [name, when, items] = HORIZONS[i]!;
      // Only Now sits on a card; Next and Later run to their columns' edges.
      const inset = i === 0 ? pad : 0;
      const x = at + inset;
      const w = size - 2 * inset;
      return [
        ...(i === 0 ? [card(k, at, top, size, H - top)] : []),
        tagPill(
          k,
          i === 0 ? 'accent' : i === 1 ? 'tint' : 'outline',
          x,
          top + pad,
          pillW,
          pillH,
          name,
        ),
        muted(k.text(x, top + pad + pillH + u * 2, w, u * 5, when, sized(k, 2.8, 2.5))),
        ...items.flatMap((item, r) => {
          const y = itemsTop + r * rowH;
          const words = k.text(x, y + u * 2.4, w, rowH - u * 3, item, {
            ...sized(k, 3.8, 3.2),
            textBold: true,
          });
          return [hairline(k, x, y, w), i === 2 ? muted(words) : words];
        }),
      ];
    }),
  ];
}

const WEEKS = ['5 Oct', '12 Oct', '19 Oct', '26 Oct', '2 Nov', '9 Nov'] as const;

// Each workstream: its name, its owner, the weeks it starts and ends (0 the plan's first day, 6 its last), how far it
// has got (a progress bar's own figure) and its status, the late one in the accent pill.
const STREAMS = [
  ['Research', 'Priya Shah', 0, 2, 100, 'Done'],
  ['Design', 'Leo Marsh', 1, 3.5, 80, 'On track'],
  ['Build', 'Sam Okoro', 2, 5.5, 40, '3 DAYS LATE'],
  ['Content', 'Ana Ruiz', 3, 5, 30, 'On track'],
  ['Testing', 'Kit Doyle', 4.5, 6, 0, 'Not started'],
] as const;
const LATE = 2;

// Where today and the launch fall, in weeks from the start.
const PLAN_TODAY = 2.5;
const PLAN_LAUNCH = 5.7;

/** Project Plan: an eyebrow and the headline; the weeks across over upright hairlines; five workstreams over hairlines,
 *  each its name over its owner, a progress bar spanning its weeks filled to how far it has got and its status at the
 *  right (a solid accent pill when late); a launch row with an accent diamond on its date; today's slate marker. */
export function ganttPlanSlide(k: Kit): Element[] {
  const { width: W } = k.box;
  const { u } = k;
  const narrow = narrowSlide(k);
  const lx = u * (narrow ? 25 : 30);
  const sw = u * (narrow ? 21 : 25);
  const gw = W - lx - sw - u * 3;
  const ww = gw / WEEKS.length;
  const at = (week: number) => lx + week * ww;
  const wTop = u * 29;
  const top = u * 35;
  const bottom = u * 93;
  const rh = (bottom - top) / (STREAMS.length + 1);
  const barH = u * 4;
  const els: Element[] = [
    ...head(
      k,
      'WEBSITE RELAUNCH · SIX WEEKS',
      'Build is three days behind; launch holds on 13\u00a0November',
      W * (narrow ? 0.8 : 0.66),
    ),
  ];
  WEEKS.forEach((date, i) => {
    els.push(
      muted(
        k.text(at(i) + u * 1.2, wTop, ww - u * 1.6, u * 4.8, date, {
          ...sized(k, 2.6, 2.3),
          textBold: true,
        }),
      ),
      uprightHairline(k, at(i), wTop, bottom - wTop),
    );
  });
  const row = (i: number, name: string, under: string) => {
    const y = top + i * rh;
    els.push(
      hairline(k, 0, y, W),
      k.text(0, y + u * 0.6, lx - u * 2, u * 4.7, name, { ...sized(k, 3.1, 2.8), textBold: true }),
      muted(k.text(0, y + u * 5.3, lx - u * 2, u * 4, under, sized(k, 2.4, 2.2))),
    );
    return y;
  };
  // Today's line before the bars, so it runs under their fills (as Roadmap's does); its pill at the rows' foot.
  const tx = at(PLAN_TODAY);
  els.push(markerLine(k, tx, wTop + u * 5.2, bottom - wTop - u * 5.2));
  STREAMS.forEach(([name, owner, from, to, done, status], i) => {
    const y = row(i, name, owner);
    const mid = y + rh / 2;
    els.push(
      // The span one progress bar, so it moves as one and a full fill reaches its end: its track in the Tinted preset
      // (a tint of the accent on a light page, a shade of it on a dark one, where the plain track sinks), filled in
      // the accent to how far it has got, with no percentage of its own: the status says how it stands.
      k.shape(
        'progress-bar',
        at(from) + u * 0.6,
        mid - barH / 2,
        (to - from) * ww - u * 1.2,
        barH,
        {
          progress: done,
          progressHidePercent: true,
          colorPreset: 'tinted',
          strokeWidth: 'none',
        },
      ),
      i === LATE
        ? tagPill(k, 'accent', W - sw, mid - u * 3, sw, u * 6, status)
        : muted(
            k.text(W - sw, y, sw, rh, status, {
              ...sized(k, 2.7, 2.4),
              textAlignX: 'right',
              textAlignY: 'middle',
            }),
          ),
    );
  });
  const ly = row(STREAMS.length, 'Launch', '13 November');
  els.push(
    hairline(k, 0, bottom, W),
    milestoneDiamond(k, at(PLAN_LAUNCH), ly + rh / 2, u * 5, 'accent'),
  );
  els.push(markerPill(k, tx, u * 94.6, u * 14, u * 5, 'TODAY'));
  return els;
}

const GATES = [
  ['24 SEP', 'Content freeze', 'In 12 days: every page signed off by its owner.'],
  ['6 OCT', 'Load test', 'Ten thousand inspectors at once.'],
  ['14 OCT', 'Go or no-go', 'The board meets at 10 am.'],
] as const;

/** Countdown: down the left an eyebrow, the days left set enormous, what they count down to, and over a hairline the
 *  date in bold and a line on it; down the right three gates over hairlines, each its date in a pill (the next solid in
 *  the accent, how soon under it; the rest tinted), its name in bold and a line on it. */
export function countdownSlide(k: Kit): Element[] {
  const { width: W, height: H } = k.box;
  const { u } = k;
  const narrow = narrowSlide(k);
  const colW = W * (narrow ? 0.44 : 0.42);
  const x0 = colW + u * (narrow ? 8 : 12);
  const rowH = H / GATES.length;
  const pillW = u * (narrow ? 17 : 19);
  const textX = x0 + pillW + u * 4;
  const w = W - textX;
  const footTop = u * 64;
  return [
    muted(eyebrow(k, 0, 0, colW, 'COUNTDOWN · LAUNCH')),
    k.text(0, u * 6.5, colW, u * 35, '38', { ...display(k, 26, 22), textAlignY: 'bottom' }),
    displayTitle(k, 0, u * 42, colW, u * 18, 'days to launch', 6.4, 5.2),
    hairline(k, 0, footTop, colW),
    k.text(0, footTop + u * 3, colW, u * 6, 'Tuesday 20 October 2027', {
      ...sized(k, 3.6, 3.2),
      textBold: true,
    }),
    muted(
      k.text(
        0,
        footTop + u * 10.5,
        colW,
        H - footTop - u * 10.5,
        'Three gates stand between us and launch day.',
        sized(k, 3.2, 2.9),
      ),
    ),
    ...GATES.flatMap(([date, name, note], i) => {
      const y = i * rowH;
      const next = i === 0;
      return [
        ...(i ? [hairline(k, x0, y, W - x0)] : []),
        tagPill(k, next ? 'accent' : 'tint', x0, y + u * 3.6, pillW, u * 6.4, date),
        k.text(textX, y + u * 3, w, u * 7, name, { ...sized(k, 4, 3.5), textBold: true }),
        muted(k.text(textX, y + u * 10.6, w, rowH - u * 12, note, sized(k, 3, 2.7))),
      ];
    }),
  ];
}

const DATES = [
  ['9', 'SEP', 'Entries open', 'Online, for every council team.'],
  ['30', 'SEP', 'Entries close', 'Midnight; late entries are not judged.'],
  ['21', 'OCT', 'Shortlist out', 'On the awards site at 9 am.'],
  ['18', 'NOV', 'Awards night', 'The Lowry, Salford. Doors at 6.30 pm.'],
] as const;
const NEXT_DATE = 1;

/** Key Dates: an eyebrow and the headline; four date tiles in a row, each the day in display type over its month in
 *  bold capitals, on a soft card or (the next one) the accent, its words in near white; under each the event in bold
 *  and a line on it. */
export function keyDatesSlide(k: Kit): Element[] {
  const { width: W, height: H } = k.box;
  const { u } = k;
  const narrow = narrowSlide(k);
  // On 16:9 each tile takes its column's full width and the row sits a little higher, so the dates fill the slide and
  // its foot is not left empty; on 4:3 the tiles are square.
  const tileTop = u * (narrow ? 35 : 31);
  const th = u * (narrow ? 24 : 36);
  const nameTop = tileTop + th + u * (narrow ? 5 : 6);
  return [
    ...head(
      k,
      'AWARDS 2027 · DATES FOR YOUR DIARY',
      'Entries close on 30 September: three weeks to go',
    ),
    ...columns(W, DATES.length, u * (narrow ? 5 : 7)).flatMap(({ at, size }, i) => {
      const [day, month, name, note] = DATES[i]!;
      const next = i === NEXT_DATE;
      const ink = next ? { textColor: ON_ACCENT } : {};
      const tw = narrow ? th : size;
      return [
        next
          ? accentShape(k, 'square', at, tileTop, tw, th, {
              borderRadius: 'lg',
              strokeWidth: 'none',
            })
          : card(k, at, tileTop, tw, th),
        k.text(at, tileTop + th * 0.04, tw, th * 0.6, day, {
          ...display(k, 14, 9),
          textAlignX: 'center',
          textAlignY: 'bottom',
          ...ink,
        }),
        (next ? (el: Element) => el : muted)(
          k.text(at, tileTop + th * 0.68, tw, u * 5, month, {
            ...slideType(k, narrow ? 2.8 : 3.4),
            textBold: true,
            textAlignX: 'center',
            ...ink,
          }),
        ),
        k.text(at, nameTop, size, u * 6.8, name, { ...sized(k, 4.4, 3), textBold: true }),
        muted(
          k.text(at, nameTop + u * 8, size - u * 2, H - nameTop - u * 8, note, sized(k, 3.4, 2.6)),
        ),
      ];
    }),
  ];
}

const PHASES = [
  ['Discover', '6 Jan to 14 Feb', 'Interviews with 40 inspectors'],
  ['Design', '17 Feb to 4 Apr', 'A prototype tested on site'],
  ['Build', '7 Apr to 27 Jun', 'A beta running in three councils'],
  ['Roll out', '30 Jun to 26 Sep', 'Every council moved over by autumn'],
] as const;
// Each phase's share of the band (fixed, so the dates an agent writes never leave a phase misdrawn), the current one
// and how far into it today falls.
const PHASE_SHARES = [0.22, 0.22, 0.28, 0.28] as const;
const CURRENT = 2;
const PHASE_TODAY = 0.45;

/** Phases: an eyebrow and the headline; one band of four phases across the slide, each named on it (done soft, the
 *  current one solid in the accent, those to come outlined), a gate diamond at each phase's end (slate when passed,
 *  outlined when to come) and the We Are Here marker over the current one; under each its dates and what it delivers;
 *  a quiet line at the foot on what a gate is. */
export function phaseBandSlide(k: Kit): Element[] {
  const { width: W, height: H } = k.box;
  const { u } = k;
  const by = u * 41;
  const bh = u * 13;
  const gap = u * 1.4;
  const els: Element[] = [
    ...head(
      k,
      'NEW INSPECTION APP · 2027',
      'We are in Build: the beta reaches three councils in June',
    ),
  ];
  const ends: number[] = [];
  let x = 0;
  PHASES.forEach(([name, dates, delivers], i) => {
    const w = PHASE_SHARES[i]! * W;
    const words: Partial<ShapeElement> = {
      label: name,
      borderRadius: 'md',
      textBold: true,
      textSize: labelPx(k, 3.2),
    };
    const bx = x + (i ? gap : 0);
    const bw = w - (i ? gap : 0) - (i < PHASES.length - 1 ? gap : 0);
    els.push(
      i < CURRENT
        ? k.shape('square', bx, by, bw, bh, {
            ...words,
            colorPreset: 'soft',
            strokeColor: undefined,
          })
        : i === CURRENT
          ? accentShape(k, 'square', bx, by, bw, bh, { ...words, strokeWidth: 'none' })
          : outlined(k, 'square', bx, by, bw, bh, words),
    );
    const datesText = k.text(bx, by + bh + u * 4, bw, u * 5, dates, {
      ...sized(k, 2.9, 2.5),
      textBold: true,
    });
    els.push(
      i === CURRENT ? datesText : muted(datesText),
      muted(k.text(bx, by + bh + u * 10, bw - u * 2, u * 14, delivers, sized(k, 3, 2.7))),
    );
    if (i === CURRENT) {
      const tx = bx + bw * PHASE_TODAY;
      els.push(
        markerPill(k, tx, by - u * 10, u * 24, u * 5.2, 'WE ARE HERE'),
        markerLine(k, tx, by - u * 4.8, u * 4.8),
      );
    }
    x += w;
    if (i < PHASES.length - 1) ends.push(x);
  });
  ends.forEach((ex, i) =>
    els.push(milestoneDiamond(k, ex, by + bh / 2, u * 5, i < CURRENT ? 'slate' : 'outline')),
  );
  els.push(
    milestoneDiamond(k, u * 2, H - u * 2.6, u * 3.4, 'outline'),
    muted(
      k.text(
        u * 6,
        H - u * 5.4,
        W - u * 6,
        u * 5.4,
        'Each gate is a go or no-go with the steering group.',
        {
          ...sized(k, 2.7, 2.4),
          textAlignY: 'middle',
        },
      ),
    ),
  );
  return els;
}

type TimeLayout = {
  id: TimeSlideLayoutId;
  category: LayoutCategoryId;
  label: string;
  description: string;
  whenToUse: string;
  build: (box: LayoutBox) => Element[];
};

const time = (
  id: TimeSlideLayoutId,
  label: string,
  description: string,
  whenToUse: string,
  build: (k: Kit) => Element[],
): TimeLayout => ({
  id,
  category: 'time',
  label,
  description,
  whenToUse,
  build: (b) => build(kit(b)),
});

// Each description says what the layout is, its whenToUse when to reach for it, when not to, and what to fill in.
export const TIME_SLIDE_LAYOUTS: readonly TimeLayout[] = [
  time(
    'slide-roadmap-lanes',
    'Roadmap',
    'Lanes of work across quarters, today marked',
    'Dated work in lanes. Not undated work. Fill title, lanes, bars, launch.',
    roadmapLanesSlide,
  ),
  time(
    'slide-milestone-story',
    'Milestones',
    'Five dated milestones down a rail',
    'A history to now. Not plans. Fill title, figure; each year, name, note.',
    milestoneStorySlide,
  ),
  time(
    'slide-horizons',
    'Now, Next, Later',
    'Three horizons, three items each',
    'A plan without dates. Not dated work. Fill title; each horizon, items.',
    horizonsSlide,
  ),
  time(
    'slide-gantt-plan',
    'Project Plan',
    'Workstreams over weeks, progress and today',
    'One project by week. Not quarters. Fill title, weeks; each stream, owner, status.',
    ganttPlanSlide,
  ),
  time(
    'slide-countdown',
    'Countdown',
    'Days left to one date, gates before it',
    'Days left to one date. Not many dates. Fill days, title, date, gates.',
    countdownSlide,
  ),
  time(
    'slide-key-dates',
    'Key Dates',
    'Four date tiles, the next one solid',
    'Dates to remember. Not times in a day. Fill title; each date, event, note.',
    keyDatesSlide,
  ),
  time(
    'slide-phase-band',
    'Phases',
    'Four phases on a band, gates, we are here',
    'Stages with dates. Not weekly detail. Fill title; each phase, dates.',
    phaseBandSlide,
  ),
];
