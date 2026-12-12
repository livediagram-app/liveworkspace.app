// The Steps slide layouts (docs/specs/007-editor/pages-mode.md "Slide layouts", Steps; Work Tracker 1734): the slides
// that show how something is done, each built for one job (a process at a glance, instructions to follow, a funnel, a
// cycle, a decision, a checklist, who does what), each headline saying what the process achieves. Pure builders on the
// slide kit, in units of the slide's height, so a 16:9 slide (178 units wide) and a 4:3 one (133) both fit; display
// type steps down on the narrower slide. Connectors are the canvas's own arrows pinned to the shapes they join. Every
// figure is words an agent writes: no shape is sized to a sample count. The sample words follow Fieldwork, the
// inspection app, through one report.
import { createPinnedArrow, type Element, type ShapeElement } from '@livedocuments/document';
import { kit, type Kit, type LayoutBox } from './page-layout-kit';
import {
  accentDot,
  accentNumber,
  accentTick,
  card,
  columns,
  display,
  displayTitle,
  eyebrow,
  HAIRLINE_FILL,
  hairline,
  muted,
  narrowSlide,
  outlined,
  slideType,
  smallLabel,
  tagPill,
} from './slide-layout-kit';
import type { LayoutCategoryId } from './layout-categories';

export type StepsSlideLayoutId =
  | 'slide-four-steps'
  | 'slide-how-to'
  | 'slide-funnel-stages'
  | 'slide-cycle-ring'
  | 'slide-decision-flow'
  | 'slide-checklist'
  | 'slide-who-does-what';

// ---------- The Steps slides' parts

/** Type `wide` units tall on a 16:9 slide, `narrow` on a 4:3 one. */
function sized(k: Kit, wide: number, narrow: number) {
  return slideType(k, narrowSlide(k) ? narrow : wide);
}

/** An eyebrow in the quieter ink over the headline, which says what the process achieves over up to two lines. */
function head(k: Kit, kicker: string, title: string, x = 0, w = k.box.width * 0.8): Element[] {
  const { u } = k;
  return [
    muted(eyebrow(k, x, 0, w, kicker)),
    displayTitle(k, x, u * 7.5, w, u * 17, title, 6.4, 5.2),
  ];
}

/** A connector: the canvas's arrow pinned from one shape's side to another's, in the hairline's slate so it reads on a
 *  light page and a dark one, angled when it turns a corner. */
function connector(
  from: ShapeElement,
  fromSide: 'n' | 'e' | 's' | 'w',
  to: ShapeElement,
  toSide: 'n' | 'e' | 's' | 'w',
  angled = false,
): Element {
  return {
    ...createPinnedArrow(from.id, fromSide, to.id, toSide),
    strokeColor: HAIRLINE_FILL,
    ...(angled ? { arrowStyle: 'angled' as const } : {}),
  };
}

// ---------- The layouts

const FOUR_STEPS = [
  ['Inspect', 'Walk the site with the checklist on the tablet.', '45 MIN'],
  ['Capture', 'Photos and notes file themselves against each item.', '10 MIN'],
  ['Review', 'A senior inspector checks it the same afternoon.', '2 HOURS'],
  ['Sign off', 'The client gets the signed report by email.', '5 MIN'],
] as const;

/** Four Steps: an eyebrow and the headline, the total time set right; a hairline rail with four numbered accent discs
 *  on it, and under each the step's name in bold, what happens in the quieter ink and its time in a tinted pill. */
export function fourStepsSlide(k: Kit): Element[] {
  const { width: W } = k.box;
  const { u } = k;
  const narrow = narrowSlide(k);
  const d = u * 11;
  const railY = u * 46;
  const totalW = W * (narrow ? 0.32 : 0.28);
  return [
    ...head(
      k,
      'HOW A REPORT GETS SIGNED OFF',
      'From site visit to signed report in under a day',
      0,
      W * (narrow ? 0.64 : 0.7),
    ),
    muted({ ...eyebrow(k, W - totalW, 0, totalW, 'END TO END'), textAlignX: 'right' as const }),
    k.text(W - totalW, u * 7.5, totalW, u * 9, 'Under 3 hours', {
      ...display(k, 5.4, 4.4),
      textAlignX: 'right',
    }),
    hairline(k, 0, railY, W),
    ...columns(W, FOUR_STEPS.length, u * 7).flatMap(({ at, size }, i) => {
      const [name, note, time] = FOUR_STEPS[i]!;
      return [
        accentNumber(k, at, railY - d / 2, d, String(i + 1).padStart(2, '0')),
        // The name over up to two lines at one size, held to the foot of its box so a short one sits just over its note.
        k.text(at, u * 54, size, u * 13, name, {
          ...sized(k, 4.4, 3.8),
          textBold: true,
          textAlignY: 'bottom',
        }),
        muted(k.text(at, u * 68, size - u * 2, u * 20, note, sized(k, 3.4, 3))),
        tagPill(k, 'tint', at, u * 89, Math.min(size, u * (narrow ? 20 : 22)), u * 6.5, time),
      ];
    }),
  ];
}

const HOW_TO = [
  ['Sign in with your email', 'Use the code we text you; there is no password to remember.'],
  ['Download today’s sites', 'Tap Sync while on the office Wi-Fi.'],
  ['Check the camera', 'Take one photo to see it file.'],
  ['Turn on offline mode', 'Reports save when the signal drops.'],
  ['Start the first site', 'Open it and follow the list.'],
] as const;

const NEEDS = ['Tablet and charger', 'Your sign-in', 'Today’s site list'] as const;

/** How-To: down the left an eyebrow, the title, how long it takes and a soft card of what to have ready (each item
 *  beside an accent dot); down the right five steps over hairlines, each its number in bold display type in the quieter
 *  ink, the instruction in bold and a hint in the quieter ink. */
export function howToSlide(k: Kit): Element[] {
  const { width: W, height: H } = k.box;
  const { u } = k;
  const narrow = narrowSlide(k);
  const colW = W * (narrow ? 0.42 : 0.36);
  const x0 = colW + u * 9;
  const w = W - x0;
  const numW = u * 14;
  const rowH = H / HOW_TO.length;
  const cardTop = u * 56;
  const pad = u * 5;
  const itemH = u * 9.5;
  return [
    muted(eyebrow(k, 0, 0, colW, 'SET-UP GUIDE')),
    displayTitle(k, 0, u * 7.5, colW, u * 26, 'Set up a tablet for your first inspection', 6, 5),
    muted(
      k.text(
        0,
        u * 35,
        colW,
        u * 14,
        'About ten minutes, before you leave the office.',
        sized(k, 3.4, 3.1),
      ),
    ),
    card(k, 0, cardTop, colW, H - cardTop),
    smallLabel(k, pad, cardTop + u * 4, colW - 2 * pad, 'YOU WILL NEED'),
    ...NEEDS.flatMap((item, i) => {
      const y = cardTop + u * 12 + i * itemH;
      return [
        accentDot(k, pad, y, itemH),
        k.text(pad + u * 5, y, colW - 2 * pad - u * 5, itemH, item, {
          ...sized(k, 3.2, 2.9),
          textBold: true,
          textAlignY: 'middle',
        }),
      ];
    }),
    ...HOW_TO.flatMap(([step, hint], i) => {
      const y = i * rowH;
      return [
        ...(i ? [hairline(k, x0, y, w)] : []),
        muted(
          k.text(x0, y + u * 3, numW, u * 8, String(i + 1).padStart(2, '0'), display(k, 5, 4.4)),
        ),
        k.text(x0 + numW, y + u * 3.4, w - numW, u * 6.5, step, {
          ...sized(k, 3.8, 3.3),
          textBold: true,
        }),
        muted(k.text(x0 + numW, y + u * 10.2, w - numW, rowH - u * 11, hint, sized(k, 3, 2.7))),
      ];
    }),
  ];
}

const STAGES = [
  ['Started a trial', '12,400'],
  ['Invited a colleague', '7,900'],
  ['Filed a first report', '3,100'],
  ['Started paying', '2,050'],
] as const;

// The share of each stage that goes on to the next, and which of those is the worst drop.
const GO_ON = ['64% go on', '▼ 39% GO ON', '66% go on'] as const;
const WORST = 1;

/** Each band this much of the widest narrower than the one above it: a fixed taper, never sized to the counts, so the
 *  counts an agent writes never leave a band misdrawn. */
export const FUNNEL_TAPER = 0.14;

/** Funnel: four soft bands down the left, centred and tapering by a fixed step, each the stage's name over its count;
 *  between bands the share that goes on, the worst drop in a solid accent pill; down the right an eyebrow, the headline,
 *  a lead and, over a hairline at the foot, the overall rate, what it counts and the source. */
export function funnelStagesSlide(k: Kit): Element[] {
  const { width: W, height: H } = k.box;
  const { u } = k;
  const narrow = narrowSlide(k);
  const fw = W * (narrow ? 0.5 : 0.54);
  const bandH = u * 16;
  const gap = (H - STAGES.length * bandH) / (STAGES.length - 1);
  const x0 = fw + u * (narrow ? 8 : 10);
  const w = W - x0;
  const footTop = u * 66;
  const els: Element[] = [];
  STAGES.forEach(([name, count], i) => {
    const bw = fw * (1 - i * FUNNEL_TAPER);
    const x = (fw - bw) / 2;
    const y = i * (bandH + gap);
    els.push(
      card(k, x, y, bw, bandH),
      muted(
        k.text(x + u * 2, y + u * 2.2, bw - u * 4, u * 4.6, name, {
          ...sized(k, 2.7, 2.5),
          textBold: true,
          textAlignX: 'center',
        }),
      ),
      k.text(x + u * 2, y + u * 7, bw - u * 4, u * 8.4, count, {
        ...display(k, 6, 5),
        textAlignX: 'center',
      }),
    );
    if (i === STAGES.length - 1) return;
    const label = GO_ON[i]!;
    const mid = y + bandH + gap / 2;
    els.push(
      i === WORST
        ? tagPill(k, 'accent', fw / 2 - u * 13, mid - u * 3, u * 26, u * 6, label)
        : muted(
            k.text(0, mid - u * 2.5, fw, u * 5, label, {
              ...sized(k, 2.9, 2.6),
              textAlignX: 'center',
              textAlignY: 'middle',
            }),
          ),
    );
  });
  return [
    ...els,
    muted(eyebrow(k, x0, 0, w, 'TRIAL TO PAID · Q2 2027')),
    displayTitle(k, x0, u * 7.5, w, u * 28, 'Most trials are lost before the first report', 6, 5),
    muted(
      k.text(
        x0,
        u * 38,
        w,
        footTop - u * 42,
        'Teams that file a report in their first week are four times as likely to pay.',
        sized(k, 3.4, 3),
      ),
    ),
    hairline(k, x0, footTop, w),
    k.text(x0, footTop + u * 3, w, u * 12, '17%', display(k, 9, 7.6)),
    muted(
      k.text(x0, footTop + u * 16, w, u * 5, 'of trials become paying teams', sized(k, 3, 2.7)),
    ),
    muted(
      k.text(x0, H - u * 5, w, u * 5, 'Source: billing records, Q2 2027.', {
        ...slideType(k, 2.6),
        textAlignY: 'bottom',
      }),
    ),
  ];
}

const LOOP = [
  ['Plan', 'Pick the three problems raised most.'],
  ['Build', 'Ship it behind a switch to ten pilot teams.'],
  ['Measure', 'Watch time on site and reports sent back.'],
  ['Learn', 'Keep it, fix it or drop it, then plan again.'],
] as const;

/** Cycle: a ring on the left, four numbered accent discs at its quarters clockwise from the top and the rhythm set in
 *  its middle; down the right an eyebrow, the headline and the four stages over hairlines, each its number, its name in
 *  bold and what happens in the quieter ink. */
export function cycleRingSlide(k: Kit): Element[] {
  const { width: W, height: H } = k.box;
  const { u } = k;
  const narrow = narrowSlide(k);
  const d = u * 11;
  const D = Math.min(u * 66, W * 0.42);
  const rx = d / 2;
  const cx = rx + D / 2;
  const cy = u * 54;
  const x0 = rx + D + d / 2 + u * (narrow ? 9 : 12);
  const w = W - x0;
  const top = u * 36;
  const rowH = (H - top) / LOOP.length;
  const at = [
    [cx, cy - D / 2],
    [cx + D / 2, cy],
    [cx, cy + D / 2],
    [cx - D / 2, cy],
  ] as const;
  const numW = u * 8;
  return [
    outlined(k, 'circle', rx, cy - D / 2, D, D, { strokeWidth: 'thick' }),
    ...at.map(([x, y], i) => accentNumber(k, x - d / 2, y - d / 2, d, String(i + 1))),
    // The rhythm a step under the headline, so the headline stays the slide's largest words (its title slot).
    k.text(cx - D * 0.38, cy - u * 9, D * 0.76, u * 9, '2 weeks', {
      ...display(k, 5.4, 4.4),
      textAlignX: 'center',
      textAlignY: 'bottom',
    }),
    muted(
      k.text(cx - D * 0.38, cy + u * 1, D * 0.76, u * 5, 'each turn of the loop', {
        ...sized(k, 2.9, 2.6),
        textAlignX: 'center',
      }),
    ),
    muted(eyebrow(k, x0, 0, w, 'HOW WE SHIP')),
    displayTitle(
      k,
      x0,
      u * 7.5,
      w,
      u * 24,
      'Every release goes round the same four stages',
      5.8,
      4.8,
    ),
    ...LOOP.flatMap(([name, note], i) => {
      const y = top + i * rowH;
      return [
        hairline(k, x0, y, w),
        muted(
          k.text(x0, y + u * 2.2, numW, u * 6, String(i + 1).padStart(2, '0'), {
            ...sized(k, 3.6, 3.2),
            textBold: true,
          }),
        ),
        k.text(x0 + numW, y + u * 2.2, w - numW, u * 6, name, {
          ...sized(k, 3.8, 3.4),
          textBold: true,
        }),
        muted(k.text(x0 + numW, y + u * 8.2, w - numW, rowH - u * 8.6, note, sized(k, 3, 2.7))),
      ];
    }),
  ];
}

/** Decision Flow: an eyebrow and the headline; two question cards down the left, each a quiet number over the question
 *  in bold; from each an arrow right to its outcome with a tinted Yes pill on it, and an arrow down with an outlined No
 *  pill (the first's No to the second question, the second's to the last outcome); the outcomes down the right on
 *  outlined cards, each its name in bold and what it takes in the quieter ink. */
export function decisionFlowSlide(k: Kit): Element[] {
  const { width: W, height: H } = k.box;
  const { u } = k;
  const qw = W * 0.42;
  const ox = W * 0.58;
  const ow = W - ox;
  const ch = u * 17;
  const rows = [u * 32, u * 59] as const;
  const lastY = u * 86;
  const pad = u * 4;
  const questions = [
    'Is the building over 18 metres tall?',
    'Was it inspected in the last 12 months?',
  ] as const;
  const outcomes = [
    [rows[0], ch, 'Full fire inspection', '3 hours · two inspectors'],
    [rows[1], ch, 'Desk review', '20 minutes · remote'],
    [lastY, H - lastY, 'Standard inspection', '90 minutes · one inspector'],
  ] as const;
  const qCards = rows.map((y) => card(k, 0, y, qw, ch) as ShapeElement);
  const oCards = outcomes.map(([y, h]) =>
    outlined(k, 'square', ox, y, ow, h, { borderRadius: 'lg' }),
  );
  const pillW = u * 13;
  const pillH = u * 5.6;
  return [
    ...head(
      k,
      'BOOKING GUIDE · WHICH INSPECTION',
      'Two questions decide which inspection a site needs',
    ),
    ...questions.flatMap((q, i) => {
      const y = rows[i]!;
      return [
        qCards[i]!,
        muted(
          k.text(pad, y + u * 2.4, qw - 2 * pad, u * 4.4, `0${i + 1}`, {
            ...slideType(k, 2.6),
            textBold: true,
          }),
        ),
        k.text(pad, y + u * 6.8, qw - 2 * pad, ch - u * 8, q, {
          ...sized(k, 3.4, 3),
          textBold: true,
        }),
      ];
    }),
    ...outcomes.flatMap(([y, h, name, note], i) => {
      const short = h < ch;
      return [
        oCards[i]!,
        k.text(ox + pad, y + u * (short ? 2 : 3), ow - 2 * pad, u * 6, name, {
          ...sized(k, 3.6, 3.2),
          textBold: true,
        }),
        muted(
          k.text(
            ox + pad,
            y + u * (short ? 8.2 : 9.4),
            ow - 2 * pad,
            u * 5,
            note,
            sized(k, 2.8, 2.6),
          ),
        ),
      ];
    }),
    connector(qCards[0]!, 'e', oCards[0]!, 'w'),
    connector(qCards[1]!, 'e', oCards[1]!, 'w'),
    connector(qCards[0]!, 's', qCards[1]!, 'n'),
    connector(qCards[1]!, 's', oCards[2]!, 'w', true),
    ...rows.flatMap((y) => [
      tagPill(
        k,
        'tint',
        (qw + ox) / 2 - pillW / 2,
        y + ch / 2 - pillH - u * 1.2,
        pillW,
        pillH,
        'YES',
      ),
      tagPill(k, 'outline', qw / 2 + u * 2.5, y + ch + u * 2.2, pillW, pillH, 'NO'),
    ]),
  ];
}

const CHECKS = [
  ['Inspectors trained', 'Done 2 July', true],
  ['Sites imported', 'Done 3 July', true],
  ['Report template approved', 'Done 4 July', true],
  ['Tablets delivered', 'Done 7 July', true],
  ['Single sign-on tested', 'Done 8 July', true],
  ['Data protection sign-off', 'DUE 9 JULY', false],
  ['Go-live briefing sent', 'DUE 11 JULY', false],
] as const;

/** Checklist: down the left an eyebrow, the title (the question the list answers) and, over a hairline at the foot, the
 *  count done and a quiet line; down the right seven checks over hairlines: a done one an accent tick, its words and when
 *  in the quieter ink; an open one an outlined circle, its words in bold and its due date in a solid accent pill. */
export function checklistSlide(k: Kit): Element[] {
  const { width: W, height: H } = k.box;
  const { u } = k;
  const narrow = narrowSlide(k);
  const colW = W * (narrow ? 0.4 : 0.35);
  const x0 = colW + u * (narrow ? 9 : 12);
  const w = W - x0;
  const rowH = H / CHECKS.length;
  const d = u * 6.4;
  const textX = x0 + d + u * 4;
  const whenW = u * (narrow ? 22 : 25);
  const textW = W - textX - whenW - u * 3;
  const footTop = u * 62;
  return [
    muted(eyebrow(k, 0, 0, colW, 'GO-LIVE · NORTHGATE')),
    displayTitle(k, 0, u * 7.5, colW, u * 30, 'Ready to go live on 14\u00a0July?', 6.4, 5.2),
    hairline(k, 0, footTop, colW),
    k.text(0, footTop + u * 3, colW, u * 14, '5 of 7', display(k, 11, 9)),
    muted(
      k.text(
        0,
        footTop + u * 19,
        colW,
        H - footTop - u * 19,
        'checks done; the last two are due this week',
        sized(k, 3, 2.7),
      ),
    ),
    ...CHECKS.flatMap(([check, when, done], i) => {
      const y = i * rowH;
      const mid = y + rowH / 2;
      const words = k.text(textX, y, textW, rowH, check, {
        ...sized(k, 3.4, 3),
        textAlignY: 'middle',
        ...(done ? {} : { textBold: true }),
      });
      return [
        ...(i ? [hairline(k, x0, y, w)] : []),
        // An open check's circle follows its words, so the words never read as a bullet's (an empty circle before a
        // line is a bullet's dot to the text slots).
        ...(done
          ? [...accentTick(k, x0, mid - d / 2, d), muted(words)]
          : [words, outlined(k, 'circle', x0, mid - d / 2, d, d, { strokeWidth: 'medium' })]),
        done
          ? muted(
              k.text(W - whenW, y, whenW, rowH, when, {
                ...sized(k, 2.9, 2.6),
                textAlignX: 'right',
                textAlignY: 'middle',
              }),
            )
          : tagPill(k, 'accent', W - whenW, mid - u * 3, whenW, u * 6, when),
      ];
    }),
  ];
}

const LANES = [
  ['Inspector', 'On site'],
  ['Reviewer', 'Back office'],
  ['Finance', 'Accounts'],
  ['Client', 'By email'],
] as const;

// Each step in its owner's lane, in order: what it is and when.
const HANDOFFS = [
  ['Inspect', 'Day 1, 9 am'],
  ['Review', 'Day 1, 2 pm'],
  ['Invoice', 'Day 1, 5 pm'],
  ['Act on it', 'Day 2'],
] as const;

/** Who Does What: an eyebrow and the headline; four lanes across the slide between hairlines, each named on the left
 *  (the role in bold over where they work, quieter); a soft step card in each lane, stepping down and to the right, each
 *  a numbered accent disc, the step in bold and when in the quieter ink, joined in order by pinned arrows. */
export function whoDoesWhatSlide(k: Kit): Element[] {
  const { width: W, height: H } = k.box;
  const { u } = k;
  const narrow = narrowSlide(k);
  const top = u * 32;
  const laneH = (H - top) / LANES.length;
  const lx = u * (narrow ? 24 : 30);
  // Each card starts one step right of the last and is half as wide again as a step, so the next card's left edge is
  // clear of the middle of the card before it, where its arrow leaves.
  const step = (W - lx) / (LANES.length + 0.5);
  const cw = W - lx - (LANES.length - 1) * step;
  const ch = laneH - u * 4;
  const d = u * 5.4;
  const cards: ShapeElement[] = [];
  const els: Element[] = [];
  LANES.forEach(([role, where], i) => {
    const y = top + i * laneH;
    els.push(
      hairline(k, 0, y, W),
      // The role over up to two lines at one size, held to the foot of its box over where they work.
      k.text(0, y + u * 1.4, lx - u * 3, u * 9.6, role, {
        ...sized(k, 3.4, 3),
        textBold: true,
        textAlignY: 'bottom',
      }),
      muted(k.text(0, y + u * 11.2, lx - u * 3, u * 5, where, sized(k, 2.8, 2.5))),
    );
  });
  HANDOFFS.forEach(([name, when], i) => {
    const x = lx + i * step;
    const y = top + i * laneH + u * 2;
    const c = card(k, x, y, cw, ch) as ShapeElement;
    cards.push(c);
    const tx = x + d + u * 5;
    const tw = cw - (tx - x) - u * 2.5;
    els.push(
      c,
      accentNumber(k, x + u * 2.5, y + (ch - d) / 2, d, String(i + 1)),
      // The step over up to two lines, held to the foot of its box so a short one sits just over when it happens.
      k.text(tx, y + u * 0.8, tw, u * 7.6, name, {
        ...sized(k, 3.6, 2.9),
        textBold: true,
        textAlignY: 'bottom',
      }),
      muted(k.text(tx, y + u * 8.6, tw, ch - u * 9, when, sized(k, 3, 2.6))),
    );
  });
  return [
    ...head(
      k,
      'A REPORT’S JOURNEY · WHO DOES WHAT',
      'Four people touch every report, each at one step',
    ),
    ...els,
    hairline(k, 0, H - u * 0.2, W),
    // Drawn over the lane hairlines unbroken: a hairline is no box for an arrow to pass behind.
    ...cards
      .slice(1)
      .map((c, i) => ({ ...connector(cards[i]!, 's', c, 'w', true), routeBehind: false })),
  ];
}

type StepsLayout = {
  id: StepsSlideLayoutId;
  category: LayoutCategoryId;
  label: string;
  description: string;
  whenToUse: string;
  build: (box: LayoutBox) => Element[];
};

const steps = (
  id: StepsSlideLayoutId,
  label: string,
  description: string,
  whenToUse: string,
  build: (k: Kit) => Element[],
): StepsLayout => ({
  id,
  category: 'steps',
  label,
  description,
  whenToUse,
  build: (b) => build(kit(b)),
});

// Each description says what the layout is, its whenToUse when to reach for it, when not to, and what to fill in.
export const STEPS_SLIDE_LAYOUTS: readonly StepsLayout[] = [
  steps(
    'slide-four-steps',
    'Four Steps',
    'Four steps on a rail, a time each',
    'A process in stages. Not steps to do. Fill title, total; each step, note, time.',
    fourStepsSlide,
  ),
  steps(
    'slide-how-to',
    'How-To',
    'Five steps to follow, what you need',
    'Steps people do. Not an overview. Fill title, lead, needs; each step, hint.',
    howToSlide,
  ),
  steps(
    'slide-funnel-stages',
    'Funnel',
    'Narrowing stages, the worst drop marked',
    'Stages that narrow. Not a ranking. Fill title, lead, rate; stages, counts, shares.',
    funnelStagesSlide,
  ),
  steps(
    'slide-cycle-ring',
    'Cycle',
    'Four stages round a ring',
    'Stages that repeat. Not one that ends. Fill title, rhythm; each stage, note.',
    cycleRingSlide,
  ),
  steps(
    'slide-decision-flow',
    'Decision Flow',
    'Two yes or no questions, three outcomes',
    'A choice by yes/no questions. Not options compared. Fill title, questions, outcomes.',
    decisionFlowSlide,
  ),
  steps(
    'slide-checklist',
    'Checklist',
    'Checks done and still due',
    'Readiness by a date. Not meeting actions. Fill title, count; each check, date.',
    checklistSlide,
  ),
  steps(
    'slide-who-does-what',
    'Who Does What',
    'Steps in the lanes of who does them',
    'A handover between roles. Not one person. Fill title; roles, steps, when.',
    whoDoesWhatSlide,
  ),
];
