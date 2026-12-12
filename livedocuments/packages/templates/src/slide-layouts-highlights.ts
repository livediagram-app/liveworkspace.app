// The Highlights slide layouts (docs/specs/007-editor/pages-mode.md "Slide layouts", Highlights; Work Tracker 1731):
// the slides that make one thing land (a figure, a quote, a customer's proof, the takeaway, news, who backs you, a
// change from before to after), each led by one thing set as large as the slide takes. Pure builders on the slide kit,
// in units of the slide's height, so a 16:9 slide (178 units wide) and a 4:3 one (133) both fit; display type steps
// down on the narrower slide. Colours are the theme's: the quieter ink is the theme's own at MUTED_INK, the accent a
// shape bound to the Bold preset (a pill, a disc, the quote mark), never coloured words, which a theme cannot re-ink.
// Every figure is words, never sample bars or rings a text fill cannot change. Sample words tell one story:
// Fieldwork's 2026 year and its customers.
import type { Element } from '@livedocuments/document';
import { LABEL_FONT_PX, LABEL_LINE_HEIGHT } from '@livedocuments/document';
import { figureTextScale, kit, type Kit, type LayoutBox } from './page-layout-kit';
import {
  accentShape,
  card,
  columns,
  eyebrow,
  hairline,
  labelledFact,
  labelPx,
  muted,
  slideType,
} from './slide-layout-kit';
import type { LayoutCategoryId } from './layout-categories';

export type HighlightsSlideLayoutId =
  | 'slide-hero-number'
  | 'slide-pull-quote'
  | 'slide-customer-story'
  | 'slide-key-takeaway'
  | 'slide-announcement'
  | 'slide-trusted-by'
  | 'slide-change';

// A slide narrower than this many units (a 4:3 one) sets its big type a step smaller.
const NARROW_UNITS = 150;
// A pill's height, and its width for a label of n characters at PILL_UNITS type: a bold capital's mean advance
// (about 0.62 of its size) per character, and room either side.
const PILL_H = 7.5;
const PILL_UNITS = 2.9;
const PILL_ADVANCE = 0.66;
const PILL_PAD = 8;

const narrow = (k: Kit) => k.box.width / k.u < NARROW_UNITS;

/** Type `wide` units tall on a 16:9 slide, `narrow` on a 4:3 one. */
function sized(k: Kit, wide: number, onNarrow: number) {
  return slideType(k, narrow(k) ? onNarrow : wide);
}

/** Display type: `sized`, bold, held to the top of its box so longer words wrap and then shrink to fit. */
function big(
  k: Kit,
  x: number,
  y: number,
  w: number,
  h: number,
  label: string,
  wide: number,
  n: number,
) {
  return k.text(x, y, w, h, label, { ...sized(k, wide, n), textBold: true, textAlignY: 'top' });
}

/** A figure in display type: `big`, but never larger than one line of it fills its box, and the box one line tall,
 *  so a figure never breaks across lines: a longer one written in (change_pages) wraps past the box and is shrunk
 *  to one line instead. */
function figure(
  k: Kit,
  x: number,
  y: number,
  w: number,
  h: number,
  label: string,
  wide: number,
  n: number,
) {
  const el = big(k, x, y, w, h, label, wide, n);
  const textScale = Math.min(el.textScale as number, figureTextScale(el.width, label));
  return { ...el, textScale, height: Math.ceil(LABEL_FONT_PX.lg * textScale * LABEL_LINE_HEIGHT) };
}

/** A small bold label in the quieter ink over the words it names (Why it moved). */
function smallLabel(k: Kit, x: number, y: number, w: number, label: string): Element {
  return muted(k.text(x, y, w, k.u * 5, label, { ...slideType(k, 2.9), textBold: true }));
}

/** An accent pill: a solid rounded bar in the theme's accent, its words in the preset's own ink, sized to them. */
function pill(k: Kit, x: number, y: number, label: string, centred = false): Element {
  const w = k.u * (PILL_PAD + label.length * PILL_UNITS * PILL_ADVANCE);
  return accentShape(k, 'square', centred ? x - w / 2 : x, y, w, k.u * PILL_H, {
    label,
    borderRadius: 'full',
    textBold: true,
    textSize: labelPx(k, PILL_UNITS),
    strokeWidth: 'none',
  });
}

/** An accent disc with a mark in it (an arrow), in the preset's own ink. */
function markDisc(k: Kit, x: number, y: number, d: number, mark: string): Element {
  return accentShape(k, 'circle', x, y, d, d, {
    label: mark,
    textBold: true,
    textSize: labelPx(k, d / k.u / 1.6),
    strokeWidth: 'none',
  });
}

/** Who said it: the name in bold over the role in the quieter ink, `h` tall. No portrait: a layout with a picture
 *  frame is not offered to a drafted deck (it ships no picture), and the words are what the slide is for. */
function person(
  k: Kit,
  x: number,
  y: number,
  w: number,
  h: number,
  name: string,
  role: string,
): Element[] {
  return [
    k.text(x, y, w, h * 0.52, name, { ...slideType(k, 3.8), textBold: true, textAlignY: 'bottom' }),
    muted(k.text(x, y + h * 0.56, w, h * 0.44, role, slideType(k, 3.2))),
  ];
}

/** A foot line in the quieter ink, `h` tall at the slide's foot, its words held to the foot. */
function footNote(k: Kit, x: number, w: number, h: number, label: string, right = false): Element {
  return muted(
    k.text(x, k.box.height - h, w, h, label, {
      ...slideType(k, 2.9),
      textAlignY: 'bottom',
      ...(right ? { textAlignX: 'right' as const } : {}),
    }),
  );
}

const REASON = 'Two enterprise plans, and fewer teams leaving in their first year.';
const REASON_UNITS = [5.6, 4.6] as const;

/** Big Number: the figure set enormous, how it moved in an accent pill over where it came from, why it moved in a
 *  column on the right, and the source under a hairline. */
export function heroNumberSlide(k: Kit): Element[] {
  const { width: W, height: H } = k.box;
  const { u } = k;
  const leftW = W * 0.62;
  const rightX = W * 0.66;
  const rightW = W - rightX;
  // The reason's four lines, tall enough and no taller, so the line under it sits close.
  const reasonH = u * (narrow(k) ? REASON_UNITS[1] : REASON_UNITS[0]) * LABEL_LINE_HEIGHT * 4;
  return [
    muted(eyebrow(k, 0, 0, leftW, 'ANNUAL RECURRING REVENUE · FY2026')),
    figure(k, 0, u * 9, leftW, u * 44, '£4.2m', 40, 30),
    pill(k, 0, u * 58, '▲ 62% YEAR ON YEAR'),
    muted(k.text(0, u * 68, leftW, u * 9, 'from £2.6m in FY2025', sized(k, 4.2, 3.8))),
    smallLabel(k, rightX, u * 12, rightW, 'WHY IT MOVED'),
    k.text(rightX, u * 19, rightW, reasonH, REASON, {
      ...sized(k, REASON_UNITS[0], REASON_UNITS[1]),
      textBold: true,
      textAlignY: 'top',
    }),
    muted(
      k.text(
        rightX,
        u * 19 + reasonH + u * 3,
        rightW,
        u * 18,
        'Enterprise is now a third of revenue, up from a tenth a year ago.',
        { ...sized(k, 4.2, 3.6), textAlignY: 'top' },
      ),
    ),
    hairline(k, 0, H - u * 9, W),
    footNote(k, 0, W * 0.66, u * 6, 'Source: Fieldwork billing, 31 December 2026'),
    footNote(k, W * 0.68, W * 0.32, u * 6, 'Finance review', true),
  ];
}

/** Quote: a quote mark in an accent disc, the words set large and light, and who said it over a hairline. */
export function pullQuoteSlide(k: Kit): Element[] {
  const { width: W, height: H } = k.box;
  const { u } = k;
  const who = u * 12;
  return [
    // The disc small and its mark as large as a label is stored (48 px), so the mark fills it and reads as a quote.
    { ...markDisc(k, 0, 0, u * 6.5, '“'), textSize: labelPx(k, 6) },
    k.text(
      0,
      u * 13,
      W * 0.9,
      H - u * 13 - who - u * 9,
      'We stopped chasing spreadsheets. Month-end went from a week of late nights to two calm days.',
      { ...sized(k, 11.5, 9), textAlignY: 'top' },
    ),
    hairline(k, 0, H - who - u * 5, W),
    ...person(k, 0, H - who, W * 0.55, who, 'Amara Okafor', 'Finance Director, Halden Foods'),
    muted(
      k.text(W * 0.58, H - who, W * 0.42, who, 'Customer interview, March 2027', {
        ...slideType(k, 3.1),
        textAlignX: 'right',
        textAlignY: 'middle',
      }),
    ),
  ];
}

const RESULTS = [
  ['3×', 'faster month-end close'],
  ['£180k', 'saved in the first year'],
] as const;

/** Customer Story: the customer's words and who said them on the left, two results set large on a soft card. */
export function customerStorySlide(k: Kit): Element[] {
  const { width: W, height: H } = k.box;
  const { u } = k;
  const cardW = W * 0.31;
  const cardX = W - cardW;
  const textW = cardX - u * 9;
  const pad = u * 5;
  const half = H / 2;
  const who = u * 11;
  return [
    muted(eyebrow(k, 0, 0, textW, 'CUSTOMER STORY · HALDEN FOODS')),
    k.text(
      0,
      u * 12,
      textW,
      H - u * 12 - who - u * 6,
      '“We stopped chasing spreadsheets. Month-end went from a week of late nights to two calm days.”',
      { ...sized(k, 7.8, 6.2), textAlignY: 'top' },
    ),
    ...person(k, 0, H - who, textW, who, 'Amara Okafor', 'Finance Director, Halden Foods'),
    card(k, cardX, 0, cardW, H),
    ...RESULTS.flatMap(([value, caption], i) => {
      const y = i * half;
      return [
        ...(i > 0 ? [hairline(k, cardX + pad, y, cardW - pad * 2)] : []),
        figure(k, cardX + pad, y + u * 11, cardW - pad * 2, u * 20, value, 17, 12.5),
        muted(
          k.text(cardX + pad, y + u * 34, cardW - pad * 2, u * 12, caption, sized(k, 3.8, 3.4)),
        ),
      ];
    }),
  ];
}

/** Key Takeaway: an accent pill naming it, the takeaway set very large, and "So what" with the consequence under a
 *  hairline, where in the deck set right. */
export function keyTakeawaySlide(k: Kit): Element[] {
  const { width: W, height: H } = k.box;
  const { u } = k;
  const rowH = u * 12;
  const rowY = H - rowH;
  return [
    pill(k, 0, 0, 'KEY TAKEAWAY'),
    big(
      k,
      0,
      u * 14,
      W * 0.92,
      rowY - u * 19,
      'Teams that invite a colleague in week one are three times as likely to stay.',
      13,
      10.5,
    ),
    hairline(k, 0, rowY - u * 5, W),
    // One line: So what, the consequence and where in the deck share its top.
    k.text(0, rowY, W * 0.14, rowH, 'So what', {
      ...sized(k, 4.2, 3.8),
      textBold: true,
      textAlignY: 'top',
    }),
    k.text(
      W * 0.16,
      rowY,
      W * 0.52,
      rowH,
      'Every new project now asks for one colleague before anything else.',
      { ...sized(k, 4.2, 3.8), textAlignY: 'top' },
    ),
    muted(
      k.text(W * 0.7, rowY, W * 0.3, rowH, 'Part 2 · Onboarding', {
        ...sized(k, 4.2, 3.8),
        textAlignX: 'right',
        textAlignY: 'top',
      }),
    ),
  ];
}

const NEWS_FACTS = [
  ['Who it is for', 'Teams of one to five'],
  ['Price', 'Free for a year'],
  ['Available', '3 March 2027'],
] as const;

/** Announcement: a New pill, the news set huge and centred, a line of what it is, and three facts along the foot. */
export function announcementSlide(k: Kit): Element[] {
  const { width: W, height: H } = k.box;
  const { u } = k;
  const factsY = H - u * 11.5;
  const centre = { textAlignX: 'center' as const };
  return [
    pill(k, W / 2, 0, 'NEW', true),
    k.text(W * 0.14, u * 14, W * 0.72, u * 40, 'Fieldwork for small teams', {
      ...sized(k, 16.5, 13.5),
      textBold: true,
      textAlignY: 'top',
      ...centre,
    }),
    muted(
      k.text(
        W * 0.12,
        u * 57,
        W * 0.76,
        u * 16,
        'Everything a five-person team needs to run its projects, set up in ten minutes.',
        { ...sized(k, 5, 4.4), ...centre },
      ),
    ),
    hairline(k, 0, factsY - u * 5, W),
    ...columns(W, NEWS_FACTS.length, u * 4).flatMap(({ at, size }, i) => {
      const [label, value] = NEWS_FACTS[i]!;
      return labelledFact(k, at, factsY, size, label, value).map((el) => ({ ...el, ...centre }));
    }),
  ];
}

const CUSTOMERS = [
  'Halden Foods',
  'Northwind',
  'Kestrel Health',
  'Brightline',
  'Orbital Labs',
  'Juniper & Co',
] as const;

/** Trusted By: how many set huge, what they do, the rating in an accent pill under it, and six customers' names as
 *  quiet wordmarks on the right, each just under its rule. */
export function trustedBySlide(k: Kit): Element[] {
  const { width: W, height: H } = k.box;
  const { u } = k;
  const leftW = W * 0.44;
  const gridX = W * 0.5;
  const gridW = W - gridX;
  const top = u * 10;
  const rows = CUSTOMERS.length / 2;
  const rowH = (H - top) / rows;
  const nameUnits = narrow(k) ? 4.6 : 5.8;
  return [
    muted(eyebrow(k, 0, 0, leftW, 'TRUSTED BY')),
    figure(k, 0, u * 9, leftW, u * 34, '4,800', 31, 23),
    // Narrow enough on 16:9 to break after "projects", so "on Fieldwork" holds together.
    k.text(0, u * 44, Math.min(leftW, u * 66), u * 16, 'teams run their projects on Fieldwork', {
      ...sized(k, 6, 5),
      textBold: true,
      textAlignY: 'top',
    }),
    pill(k, 0, u * 63, '4.8 OUT OF 5'),
    muted(
      k.text(0, u * 73, leftW, u * 6, 'from 1,200 reviews', {
        ...slideType(k, 3.2),
        textAlignY: 'top',
      }),
    ),
    ...columns(gridW, 2, u * 6).flatMap(({ at, size }, col) =>
      Array.from({ length: rows }, (_, row) => {
        const y = top + row * rowH;
        return [
          hairline(k, gridX + at, y, size),
          muted(
            k.text(gridX + at, y + u * 3, size, u * nameUnits * 2.6, CUSTOMERS[row * 2 + col]!, {
              ...slideType(k, nameUnits),
              textBold: true,
              textAlignY: 'top',
            }),
          ),
        ];
      }).flat(),
    ),
  ];
}

// The figures a side of The Change holds at full size: a before and after such as £1.2m and £300k, or 120 and 45.
const CHANGE_FIGURE_CHARS = 5;

/** The Change: the change as a headline, before in the quieter ink, an accent arrow disc, and after on a soft card,
 *  each a small label naming the side and the unit, the figure in display type, and a line of how. Both figures take
 *  one size, set so five characters fit a side's width, so the figures an agent writes in keep it. */
export function changeSlide(k: Kit): Element[] {
  const { width: W, height: H } = k.box;
  const { u } = k;
  const tight = narrow(k);
  const d = u * 10;
  const gap = u * 3;
  const pad = u * 5;
  // The two sides are as wide as each other: before on the slide, after inside the card's padding.
  const sideW = (W - 2 * gap - d - 2 * pad) / 2;
  const cardX = sideW + gap + d + gap;
  const figScale = Math.min(
    slideType(k, 22).textScale,
    figureTextScale(sideW, '0'.repeat(CHANGE_FIGURE_CHARS)),
  );
  const figH = Math.ceil(LABEL_FONT_PX.lg * figScale * LABEL_LINE_HEIGHT);
  // The band (labels, figures, lines of how, the card) sits midway down the room under the headline, so a 4:3
  // slide's shorter figures leave no hollow foot.
  const bandH = u * 10 + figH + u * 14 + pad;
  const bandY = u * 38 + Math.max(0, H - u * 38 - bandH) / 2;
  const figY = bandY + u * 10;
  const side = (x: number, label: string, value: string, note: string, quiet: boolean) => {
    const fig = k.text(x, figY, sideW, figH, value, {
      textSize: 'lg',
      textScale: figScale,
      textBold: true,
      textAlignY: 'top',
    });
    return [
      smallLabel(k, x, bandY + u * 5, sideW, label),
      quiet ? muted(fig) : fig,
      muted(
        k.text(x, figY + figH + u * 2, sideW, u * 14, note, {
          ...sized(k, 4, 3.5),
          textAlignY: 'top',
        }),
      ),
    ];
  };
  return [
    muted(eyebrow(k, 0, 0, W * 0.7, 'MONTH-END CLOSE · HALDEN FOODS')),
    // Narrow enough to break after "takes", so "two days, not eleven" holds together.
    big(
      k,
      0,
      u * 8,
      tight ? u * 90 : u * 112,
      u * 28,
      'Closing the books takes two days, not eleven',
      9,
      7.4,
    ),
    ...side(0, 'BEFORE · DAYS TO CLOSE', '11', 'Spreadsheets by email', true),
    markDisc(k, sideW + gap, figY + (figH - d) / 2, d, '→'),
    card(k, cardX, bandY, W - cardX, Math.min(H - bandY, bandH)),
    ...side(cardX + pad, 'AFTER · DAYS TO CLOSE', '2', 'One shared ledger', false),
  ];
}

type HighlightsLayout = {
  id: HighlightsSlideLayoutId;
  category: LayoutCategoryId;
  label: string;
  description: string;
  whenToUse: string;
  build: (box: LayoutBox) => Element[];
};

const highlight = (
  id: HighlightsSlideLayoutId,
  label: string,
  description: string,
  whenToUse: string,
  build: (k: Kit) => Element[],
): HighlightsLayout => ({
  id,
  category: 'highlights',
  label,
  description,
  whenToUse,
  build: (b) => build(kit(b)),
});

// Each description says what the layout is, its whenToUse when to reach for it, when not to, and what to fill in.
export const HIGHLIGHTS_SLIDE_LAYOUTS: readonly HighlightsLayout[] = [
  highlight(
    'slide-hero-number',
    'Big Number',
    'One figure set enormous, how it moved in a pill, why it moved beside it, and its source',
    'One headline figure, how it moved and why. Not for several figures of equal weight (Data). Fill figures with the number (£4.2m), title with why it moved, subtitle with a supporting line, and body: what it counts, the move (▲ 62% ON LAST YEAR, under 20 letters), where it came from, the reason’s label, the source, a footer.',
    heroNumberSlide,
  ),
  highlight(
    'slide-pull-quote',
    'Quote',
    'One quote set large under a quote mark, and who said it',
    'Someone else’s words make the point. Not for a customer’s words with results (Customer Story). Fill title with the quote (under 30 words, no quote marks), figures with “, and body with name, role and where or when said.',
    pullQuoteSlide,
  ),
  highlight(
    'slide-customer-story',
    'Customer Story',
    'A customer’s words and who said them, beside two results set large on a card',
    'Proof from one customer: what they said and got. Not for words without results (Quote). Fill title with their words in quote marks (under 30 words), figures with two results (3×, £180k), and body: the eyebrow (CUSTOMER STORY · who), name, role, each result’s caption.',
    customerStorySlide,
  ),
  highlight(
    'slide-key-takeaway',
    'Key Takeaway',
    'The one thing to remember set very large under a pill, and so what follows',
    'The one sentence to remember, or a statement that must land. Not for a statement with three reasons (Statement and Support). Fill title with the takeaway (under 16 words), body with the pill (KEY TAKEAWAY), "So what", the consequence and where in the deck.',
    keyTakeawaySlide,
  ),
  highlight(
    'slide-announcement',
    'Announcement',
    'News set huge and centred under a New pill, a line of what it is, and who, price and when',
    'News for the room: a launch, a change or a date. Not to open the deck (Cover). Fill title with the news (under 6 words), subtitle with what it is, and body with the pill (NEW), then three facts, each a label and value (who for, price, available).',
    announcementSlide,
  ),
  highlight(
    'slide-trusted-by',
    'Trusted By',
    'How many use it set huge, a rating in a pill, and six customers named in a grid',
    'How many use it, how they rate it, and who. Not for a result (Big Number) or several metrics (Data). Fill figures with the count (4,800), title with what they do, and body: the eyebrow (TRUSTED BY), rating (4.8 OUT OF 5), how many rated it, six customer names.',
    trustedBySlide,
  ),
  highlight(
    'slide-change',
    'The Change',
    'The change as a headline, then before and after set large at one size, an arrow between',
    'One measure that moved. Not for several measures (Data), two options (Detail) or two photos (Media). Fill title with the change (under 10 words), figures with before, the arrow and after, each up to five characters (£1.2m, →, £300k), and body with the eyebrow, then each side’s label naming the unit (BEFORE · DAYS TO CLOSE) and its line of how.',
    changeSlide,
  ),
];
