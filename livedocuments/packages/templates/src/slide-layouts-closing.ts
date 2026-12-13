// The Closing slide layouts (docs/specs/007-editor/pages-mode.md "Slide layouts", Closing; Work Tracker 1738): the
// slides a deck ends on, each built for one job (the bottom line and three takeaways, one ask of the room, actions with
// owners and dates, the people behind the work, the floor opened for questions, where to go next, and the last thanks),
// each led by one thing. Pure builders on the slide kit, in units of the slide's height, so a 16:9 slide (178 units
// wide) and a 4:3 one (133) both fit; display type steps down on the narrower slide. Every word is text an agent fills,
// a picture frame (round) appears only on Team, whose job is its people's faces, and words on the solid accent are
// in the Bold preset's own ink. The sample words follow Fieldwork, the inspection app, at the end of its pilot review.
import type { Element } from '@livedocuments/document';
import { kit, type Kit, type LayoutBox } from './page-layout-kit';
import {
  accentNumber,
  accentShape,
  columns,
  display,
  displayTitle,
  eyebrow,
  hairline,
  labelledFact,
  labelPx,
  lead,
  muted,
  narrowSlide,
  slideType,
  smallLabel,
  tagPill,
} from './slide-layout-kit';
import type { LayoutCategoryId } from './layout-categories';

export type ClosingSlideLayoutId =
  | 'slide-takeaways'
  | 'slide-the-ask'
  | 'slide-actions-owners'
  | 'slide-the-team'
  | 'slide-open-questions'
  | 'slide-resources-grid'
  | 'slide-thank-you';

// ---------- The Closing slides' parts

/** Type `wide` units tall on a 16:9 slide, `narrow` on a 4:3 one. */
function sized(k: Kit, wide: number, narrow: number) {
  return slideType(k, narrowSlide(k) ? narrow : wide);
}

/** An eyebrow in the quieter ink over the headline, which says what the slide adds up to over up to two lines. */
function head(k: Kit, kicker: string, title: string, w = k.box.width * 0.84): Element[] {
  const { u } = k;
  return [
    muted(eyebrow(k, 0, 0, w, kicker)),
    displayTitle(k, 0, u * 7.5, w, u * 17, title, 6.4, 5.2),
  ];
}

/** A round picture frame `d` across: a person's photo (Team). */
function portrait(k: Kit, x: number, y: number, d: number): Element {
  return { ...k.image(x, y, d, d), borderRadius: 'full' };
}

// ---------- The layouts

const TAKEAWAYS = [
  [
    'Reports take minutes, not hours',
    'Two hours down to twenty-five minutes, written up on site before the next visit.',
  ],
  [
    'Nothing is lost between visits',
    'Photos and notes sync the moment there is signal, even after a day underground.',
  ],
  [
    'It pays for itself in a year',
    '£240k returns £265k in saved inspector time by month eleven of the roll-out.',
  ],
] as const;

/** Takeaways: down the left an eyebrow, the bottom line in display type and, over a hairline at the foot, where it was
 *  said; down the right three takeaways over hairlines, each a number in an accent disc, the point in bold and a note. */
export function takeawaysSlide(k: Kit): Element[] {
  const { width: W, height: H } = k.box;
  const { u } = k;
  const narrow = narrowSlide(k);
  const colW = W * (narrow ? 0.34 : 0.34);
  const x0 = colW + u * (narrow ? 7 : 10);
  const rw = W - x0;
  const rh = H / TAKEAWAYS.length;
  const d = u * (narrow ? 7 : 8);
  const tx = x0 + d + u * 4;
  const tw = W - tx;
  const footTop = u * 80;
  const els: Element[] = [
    muted(eyebrow(k, 0, 0, colW, 'IN SUMMARY')),
    displayTitle(k, 0, u * 7.5, colW, u * 60, 'Fieldwork pays for itself inside a year', 9, 7),
    hairline(k, 0, footTop, colW),
    muted(
      k.text(0, footTop, colW, H - footTop, 'Northgate pilot review', {
        ...sized(k, 2.9, 2.6),
        textAlignY: 'middle',
      }),
    ),
  ];
  const discs: Element[] = [];
  TAKEAWAYS.forEach(([point, note], i) => {
    const y = i * rh;
    els.push(
      hairline(k, x0, y, rw),
      k.text(tx, y + u * 3.6, tw, u * 11, point, {
        ...sized(k, 4.6, 3.2),
        textBold: true,
        textAlignY: 'top',
      }),
      muted(k.text(tx, y + u * 15, tw, rh - u * 16, note, sized(k, 3.6, 2.9))),
    );
    discs.push(accentNumber(k, x0, y + u * 4, d, String(i + 1)));
  });
  // The discs after the words, so no point reads as a bullet's.
  return [...els, ...discs];
}

const ASK_FACTS = [
  ['THE COST', '£240k'],
  ['PAYS BACK IN', '11 months'],
  ['LIVE BY', 'March 2028'],
] as const;

/** The Ask: a solid accent pill naming the kind of ask beside a quiet eyebrow; the ask in display type; a line of why;
 *  over a hairline three labelled facts, each value in bold display type. */
export function theAskSlide(k: Kit): Element[] {
  const { width: W } = k.box;
  const { u } = k;
  const narrow = narrowSlide(k);
  const pillW = u * 31;
  // The why line keeps one gap under the ask, and the facts one under the why, on both shapes: the 4:3 ask is set
  // smaller, so its lines end higher and the rest comes up with them.
  const leadTop = u * (narrow ? 45 : 54);
  const factsTop = u * (narrow ? 66 : 72);
  const els: Element[] = [
    muted(eyebrow(k, pillW + u * 4, 0, W - pillW - u * 4, 'FOR THE BOARD · 30 JANUARY')),
    displayTitle(
      k,
      0,
      u * 11,
      W * (narrow ? 0.96 : 0.9),
      leadTop - u * 12,
      'Approve £240k to give every inspector Fieldwork by March',
      10.6,
      8.4,
    ),
    lead(
      k,
      0,
      leadTop,
      W * 0.8,
      u * 14,
      'The pilot cut report time by 80% and paid for itself in eleven months.',
    ),
    hairline(k, 0, factsTop, W),
  ];
  columns(W, ASK_FACTS.length, u * 6).forEach(({ at, size }, i) => {
    const [label, value] = ASK_FACTS[i]!;
    els.push(
      smallLabel(k, at, factsTop + u * 4, size, label),
      k.text(at, factsTop + u * 10, size, u * 14, value, {
        ...display(k, 6, 4.8),
        textAlignY: 'top',
      }),
    );
  });
  // The pill after the eyebrow's words.
  els.push(tagPill(k, 'accent', 0, u * 0.6, pillW, u * 5.4, 'DECISION NEEDED'));
  return els;
}

const ACTIONS = [
  ['Sign the contract with Fieldwork', 'Priya Shah', 'THIS WEEK'],
  ['Train the first ten inspectors', 'Dana Whitfield', '20 JAN'],
  ['Move the old reports across', 'Tom Reyes', '14 FEB'],
  ['Review the first month together', 'Everyone', '6 MAR'],
] as const;

/** Actions and Owners: an eyebrow and the headline; Action, Owner and By over the columns; four rows over hairlines,
 *  each its number (quieter), the action in bold, its owner and its date in a pill, the first solid in the accent. */
export function actionsOwnersSlide(k: Kit): Element[] {
  const { width: W, height: H } = k.box;
  const { u } = k;
  const narrow = narrowSlide(k);
  const numW = u * 9;
  const dateW = u * (narrow ? 22 : 26);
  const ownerX = W * (narrow ? 0.58 : 0.6);
  const ownerW = W - dateW - u * 4 - ownerX;
  const actionW = ownerX - numW - u * 4;
  const labelsTop = u * 30;
  const rowsTop = u * 37;
  const rh = (H - rowsTop) / ACTIONS.length;
  const pillH = u * 5.6;
  const els: Element[] = [
    ...head(k, 'NEXT STEPS · AGREED TODAY', 'Four things happen before the roll-out starts'),
    smallLabel(k, numW, labelsTop, actionW, 'ACTION'),
    smallLabel(k, ownerX, labelsTop, ownerW, 'OWNER'),
    muted(
      k.text(W - dateW, labelsTop, dateW, u * 5, 'BY', {
        ...slideType(k, 2.9),
        textBold: true,
        textAlignX: 'right',
      }),
    ),
  ];
  const pills: Element[] = [];
  ACTIONS.forEach(([action, owner, when], i) => {
    const y = rowsTop + i * rh;
    const mid = { textAlignY: 'middle' as const };
    els.push(
      hairline(k, 0, y, W),
      muted(
        k.text(0, y + u * 0.6, numW, rh - u * 1.2, `0${i + 1}`, {
          ...sized(k, 3.4, 2.9),
          textBold: true,
          ...mid,
        }),
      ),
      k.text(numW, y + u * 0.6, actionW, rh - u * 1.2, action, {
        ...sized(k, 4.4, 2.9),
        textBold: true,
        ...mid,
      }),
      k.text(ownerX, y + u * 0.6, ownerW, rh - u * 1.2, owner, { ...sized(k, 3.8, 2.9), ...mid }),
    );
    pills.push(
      tagPill(
        k,
        i === 0 ? 'accent' : 'outline',
        W - dateW,
        y + (rh - pillH) / 2,
        dateW,
        pillH,
        when,
      ),
    );
  });
  // The pills after the words, so no date reads as a bullet's.
  return [...els, ...pills];
}

const PEOPLE = [
  ['Priya Shah', 'Product lead', 'The roll-out plan'],
  ['Dana Whitfield', 'Lead inspector', 'Working on site'],
  ['Tom Reyes', 'Engineering', 'Sync and offline'],
  ['Lena Fischer', 'Design', 'Report templates'],
] as const;

/** Team: down the left an eyebrow, the headline and a lead; down the right four people two by two, each over a hairline
 *  a round photo frame, the name in bold and the role, then what to ask them about. */
export function theTeamSlide(k: Kit): Element[] {
  const { width: W, height: H } = k.box;
  const { u } = k;
  const narrow = narrowSlide(k);
  const colW = W * (narrow ? 0.33 : 0.32);
  const x0 = colW + u * (narrow ? 6 : 9);
  const cols = columns(W - x0, 2, u * (narrow ? 5 : 7));
  const rh = H / 2;
  const d = u * (narrow ? 13 : 16);
  // The lead's first line level with the top of the second row's portraits (its box sits a line's leading above).
  const leadTop = rh + u * 2.5;
  const els: Element[] = [
    muted(eyebrow(k, 0, 0, colW, 'THE PILOT TEAM')),
    displayTitle(
      k,
      0,
      u * 7.5,
      colW,
      leadTop - u * 8,
      'Four people took Fieldwork from idea to forty inspectors',
      6.4,
      5,
    ),
    lead(k, 0, leadTop, colW, u * 24, 'Ask any of us; we are here all afternoon.'),
  ];
  const frames: Element[] = [];
  PEOPLE.forEach(([name, role, about], i) => {
    const { at, size } = cols[i % 2]!;
    const x = x0 + at;
    const y = Math.floor(i / 2) * rh;
    // The name and role under the photo, the full width of the column.
    const ny = y + u * 4 + d + u * 1.5;
    const nameH = u * (narrow ? 6 : 6.6);
    const below = ny + nameH + u * 6.5;
    els.push(
      hairline(k, x, y, size),
      k.text(x, ny, size, nameH, name, {
        ...sized(k, 4, 3),
        textBold: true,
        textAlignY: 'bottom',
      }),
      muted(k.text(x, ny + nameH + u * 0.4, size, u * 5.5, role, sized(k, 3.1, 2.5))),
      smallLabel(k, x, below, size, 'ASK ABOUT'),
      k.text(x, below + u * 5.5, size, rh - (below - y) - u * 7, about, {
        ...sized(k, 3.4, 2.8),
        textBold: true,
        textAlignY: 'top',
      }),
    );
    frames.push(portrait(k, x, y + u * 4, d));
  });
  return [...els, ...frames];
}

const PROMPTS = [
  'What happens to ten years of paper reports in the archive?',
  'Does it still work in a basement with no signal at all?',
  'Who pays for Fieldwork once the pilot year ends?',
] as const;

/** Questions: down the left a solid accent disc holding a question mark, Questions? set very large, how to ask
 *  (quieter) and, over a hairline at the foot, how long there is; down the right three questions the room may have, over hairlines. */
export function openQuestionsSlide(k: Kit): Element[] {
  const { width: W, height: H } = k.box;
  const { u } = k;
  const narrow = narrowSlide(k);
  const colW = W * (narrow ? 0.52 : 0.5);
  const x0 = colW + u * (narrow ? 6 : 10);
  const rw = W - x0;
  const d = u * 14;
  const top = u * 9;
  const rh = (H - top) / PROMPTS.length;
  const footTop = u * 80;
  const els: Element[] = [
    k.text(0, u * 21, colW, u * 29, 'Questions?', {
      ...display(k, 12.4, 9.4),
      textAlignY: 'middle',
    }),
    lead(k, 0, u * 53, colW, u * 16, 'Ask now, or any time at fieldwork.app/ask'),
    hairline(k, 0, footTop, colW),
    muted(
      k.text(0, footTop, colW, H - footTop, 'Q&A · 15 minutes', {
        ...sized(k, 2.9, 2.6),
        textAlignY: 'middle',
      }),
    ),
    smallLabel(k, x0, 0, rw, 'YOU MIGHT BE WONDERING'),
  ];
  PROMPTS.forEach((prompt, i) => {
    const y = top + i * rh;
    els.push(
      hairline(k, x0, y, rw),
      k.text(x0, y + u * 3.5, rw, rh - u * 6, prompt, {
        ...sized(k, 4.4, 3.6),
        textBold: true,
        textAlignY: 'top',
      }),
    );
  });
  // The disc after the words: a question mark in the Bold preset's own ink on the solid accent (a colour of the
  // shape's own would drop the preset's fill).
  els.push(
    accentShape(k, 'circle', 0, 0, d, d, {
      label: '?',
      textBold: true,
      textSize: labelPx(k, 8),
    }),
  );
  return els;
}

const RESOURCES = [
  ['GUIDE', 'The inspector’s handbook', 'fieldwork.app/handbook'],
  ['VIDEO', 'Your first report, filmed', 'fieldwork.app/start'],
  ['TEMPLATE', 'Council report templates', 'fieldwork.app/templates'],
  ['COMMUNITY', 'Ask other councils', 'fieldwork.app/community'],
] as const;

/** Resources: an eyebrow and the headline; four resources two by two, each over a hairline a pill naming its kind (the
 *  first solid in the accent, the rest outlined), its title in bold and its link (quieter). */
export function resourcesGridSlide(k: Kit): Element[] {
  const { width: W, height: H } = k.box;
  const { u } = k;
  const narrow = narrowSlide(k);
  const top = u * 31;
  const rh = (H - top) / 2;
  const cols = columns(W, 2, u * (narrow ? 6 : 10));
  const pillW = u * (narrow ? 21 : 24);
  const els: Element[] = [...head(k, 'KEEP GOING', 'Everything you need to start on Monday')];
  const pills: Element[] = [];
  RESOURCES.forEach(([kind, title, where], i) => {
    const { at, size } = cols[i % 2]!;
    const y = top + Math.floor(i / 2) * rh;
    els.push(
      hairline(k, at, y, size),
      k.text(at, y + u * 12, size, u * 10, title, {
        ...sized(k, 5, 3.6),
        textBold: true,
        textAlignY: 'top',
      }),
      muted(k.text(at, y + u * 22.5, size, u * 7, where, sized(k, 3.8, 3))),
    );
    pills.push(tagPill(k, i === 0 ? 'accent' : 'outline', at, y + u * 4, pillW, u * 5.4, kind));
  });
  return [...els, ...pills];
}

/** Thank You: Thank you set huge across the top and a line under it (quieter); over a hairline at the foot the
 *  speaker's initials in a solid accent disc, their name and role, and where to find them as two labelled facts. No
 *  picture frame, so a whole deck an assistant drafts can end on it (drafts offer no layout with an empty frame). */
export function thankYouSlide(k: Kit): Element[] {
  const { width: W, height: H } = k.box;
  const { u } = k;
  const narrow = narrowSlide(k);
  const footTop = u * 64;
  const d = u * (narrow ? 18 : 22);
  const py = footTop + (H - footTop - d) / 2 + u * 1;
  const nx = d + u * 5;
  const factsX = W * (narrow ? 0.54 : 0.56);
  const nw = factsX - nx - u * 4;
  return [
    k.text(0, u * 4, W * 0.92, u * 30, 'Thank you', { ...display(k, 22, 17), textAlignY: 'top' }),
    lead(k, 0, u * 38, W * 0.8, u * 10, 'Questions now, or any time after.'),
    hairline(k, 0, footTop, W),
    k.text(nx, py, nw, d * 0.55, 'Maya Okafor', {
      ...sized(k, 4.8, 3.8),
      textBold: true,
      textAlignY: 'bottom',
    }),
    muted(
      k.text(nx, py + d * 0.58, nw, d * 0.42, 'Head of Product, Fieldwork', sized(k, 3.2, 2.6)),
    ),
    ...labelledFact(k, factsX, footTop + u * 7, W - factsX, 'Email', 'maya@fieldwork.app'),
    ...labelledFact(k, factsX, footTop + u * 21, W - factsX, 'Slides', 'fieldwork.app/summit'),
    // The disc after the words, its initials in the Bold preset's own ink.
    accentShape(k, 'circle', 0, py, d, d, {
      label: 'MO',
      textBold: true,
      textSize: labelPx(k, d / u / 2.6),
    }),
  ];
}

type ClosingLayout = {
  id: ClosingSlideLayoutId;
  category: LayoutCategoryId;
  label: string;
  description: string;
  whenToUse: string;
  build: (box: LayoutBox) => Element[];
};

const closing = (
  id: ClosingSlideLayoutId,
  label: string,
  description: string,
  whenToUse: string,
  build: (k: Kit) => Element[],
): ClosingLayout => ({
  id,
  category: 'closing',
  label,
  description,
  whenToUse,
  build: (b) => build(kit(b)),
});

// Each description says what the layout is, its whenToUse when to reach for it, when not to, and what to fill in.
export const CLOSING_SLIDE_LAYOUTS: readonly ClosingLayout[] = [
  closing(
    'slide-takeaways',
    'Takeaways',
    'The bottom line and three numbered takeaways',
    'Sum up: a bottom line, 3 points. Not actions. Fill title, place; each point, note.',
    takeawaysSlide,
  ),
  closing(
    'slide-the-ask',
    'The Ask',
    'One ask in display type, three facts under it',
    'End on one ask or decision. Not several actions. Fill pill, title, why, 3 facts.',
    theAskSlide,
  ),
  closing(
    'slide-actions-owners',
    'Actions and Owners',
    'Four actions, each an owner and a date',
    'Actions agreed, owners, dates. Not one ask. Fill title; each action, owner, date.',
    actionsOwnersSlide,
  ),
  closing(
    'slide-the-team',
    'Team',
    'Four people, each a photo, a role and what to ask them',
    'The people behind the work. Not one persona. Fill title, lead; each name, role, ask.',
    theTeamSlide,
  ),
  closing(
    'slide-open-questions',
    'Questions',
    'Questions? set large beside three the room may ask',
    'Open the floor to Q&A. Not answers. Fill title, how to ask, time; 3 questions.',
    openQuestionsSlide,
  ),
  closing(
    'slide-resources-grid',
    'Resources',
    'Four resources, each a kind, a title and a link',
    'Where to go next: 4 links. Not one ask. Fill title; each kind, title, link.',
    resourcesGridSlide,
  ),
  closing(
    'slide-thank-you',
    'Thank You',
    'Thank you set huge, the speaker and where to find them',
    'The last slide: thanks, who spoke. Not Q&A. Fill title, line, name, role, contacts.',
    thankYouSlide,
  ),
];
