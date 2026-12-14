// The poster and social-graphic slide layouts (docs/specs/007-editor/pages-mode.md "Slide layouts", Media, "Posters and
// social graphics"; Work Tracker 1765): the Media slides whose display type is the picture, each a page to print, post
// or show as one graphic (a headline, a number, a picture poster, a quote card, a launch, a social post, an event).
// Pure builders on the slide kit, in units of the slide's height, so a 16:9 slide (178 units wide) and a 4:3 one (133)
// both fit; poster type steps down on the narrower slide. The accent is an accent field (a full-bleed panel in the
// theme's Bold colour) or a pill, its words in near white; everything else is the theme's ink, its quieter ink and
// hairlines. Sample words tell one story: Fieldwork's spring campaign, its tablet's launch and its Field Day.
import type { Element, ShapeElement } from '@livedocuments/document';
import { kit, type Kit, type LayoutBox } from './page-layout-kit';
import {
  accentField,
  accentShape,
  bleedImage,
  eyebrow,
  hairline,
  headerLine,
  labelledFact,
  labelPx,
  muted,
  narrowSlide,
  onAccent,
  onAccentQuiet,
  onAccentRule,
  posterFigure,
  posterLines,
  posterType,
  slideType,
} from './slide-layout-kit';
import type { LayoutCategoryId } from './layout-categories';

export type PosterSlideLayoutId =
  | 'slide-poster-headline'
  | 'slide-poster-number'
  | 'slide-poster-picture'
  | 'slide-quote-card'
  | 'slide-poster-launch'
  | 'slide-social-post'
  | 'slide-event-card';

// A pill's height, and its width for a label of n characters at PILL_UNITS type: a bold capital's mean advance per
// character, and room either side (as the Highlights pills are sized).
const PILL_H = 7;
const PILL_UNITS = 2.7;
const PILL_ADVANCE = 0.66;
const PILL_PAD = 8;

/** An accent pill sized to its words, at `x` (or ending at `x` when `right`). */
function pill(k: Kit, x: number, y: number, label: string, right = false): ShapeElement {
  const w = k.u * (PILL_PAD + label.length * PILL_UNITS * PILL_ADVANCE);
  return accentShape(k, 'square', right ? x - w : x, y, w, k.u * PILL_H, {
    label,
    borderRadius: 'full',
    strokeWidth: 'none',
    textBold: true,
    textSize: labelPx(k, PILL_UNITS),
  });
}

/** A quiet line set at the foot of its box, `h` tall. */
function footLine(
  k: Kit,
  x: number,
  y: number,
  w: number,
  h: number,
  label: string,
  units = 2.9,
): Element {
  return muted(k.text(x, y, w, h, label, { ...slideType(k, units), textAlignY: 'bottom' }));
}

/** Headline Poster: a header line over a hairline, the headline at poster size from edge to edge over up to three
 *  lines, and a hairline over a quiet sign-off and where to find you in an accent pill. */
export function headlinePosterSlide(k: Kit): Element[] {
  const { width: W, height: H } = k.box;
  const { u } = k;
  const footY = H - u * 10;
  const address = pill(k, W, H - u * PILL_H, 'fieldwork.app', true);
  return [
    ...headerLine(k, 'FIELDWORK · SPRING CAMPAIGN 2027', 'NO. 03'),
    // Set on the foot's hairline, the room above it open, as a poster sets its line.
    k.text(0, u * 14, W, footY - u * 18, 'Paper stays in the office.', {
      ...posterType(k, 'headline'),
      textAlignY: 'bottom',
    }),
    hairline(k, 0, footY, W),
    footLine(
      k,
      0,
      footY + u * 2,
      W - address.width - u * 6,
      H - footY - u * 2,
      'Every report signed before you leave the roof.',
      3,
    ),
    address,
  ];
}

/** Number Poster: an accent field from the left edge holding what it counts and the figure in near white; beside it
 *  what the figure means in one bold sentence, and a hairline over its source. */
export function numberPosterSlide(k: Kit): Element[] {
  const { width: W, height: H } = k.box;
  const { u, bleed: b } = k;
  const fw = W * (narrowSlide(k) ? 0.6 : 0.58);
  const x = fw + u * 8;
  const w = W - x;
  const inner = fw - u * 6;
  const figure = posterFigure(k, 0, 0, inner, '2.4m', 'figure');
  const figureY = (H - figure.height) / 2 + u * 4;
  return [
    accentField(k, -b, -b, fw + b, H + 2 * b),
    onAccentQuiet(eyebrow(k, 0, 0, inner, 'FILED ON SITE IN 2026')),
    onAccent({ ...figure, y: Math.round(k.box.y + figureY) }),
    k.text(
      x,
      figureY,
      w,
      posterLines(k, 'statement', 5),
      'reports finished on the roof, not typed up that night.',
      {
        ...posterType(k, 'statement'),
        textAlignY: 'top',
      },
    ),
    hairline(k, x, H - u * 10, w),
    footLine(k, x, H - u * 8, w, u * 8, 'Source: Fieldwork, 31 December 2026', 2.6),
  ];
}

// The quote mark's column, in units on a 16:9 and a 4:3 slide: room for the mark at its poster size (POSTER_TYPE.mark)
// with the fifth to spare posterFigure keeps, so it hangs at full size beside the words.
const QUOTE_MARK_COLUMN = [60, 44] as const;

const EVENT_FACTS = [
  ['When', '14 May, 9:00'],
  ['Where', 'Tetley, Leeds'],
] as const;

/** Picture Poster: the picture across the top to the slide's edges; under it the title at poster size, a column of
 *  two labelled facts beside it, and a hairline over a quiet line. */
export function picturePosterSlide(k: Kit): Element[] {
  const { width: W, height: H } = k.box;
  const { u, bleed: b } = k;
  const ph = narrowSlide(k) ? 54 * u : 56 * u;
  const cw = narrowSlide(k) ? 38 * u : 48 * u;
  const tw = W - cw - u * 6;
  const top = ph + u * 5;
  const footY = H - u * 8.5;
  return [
    bleedImage(k, -b, -b, W + 2 * b, ph + b),
    k.text(0, top, tw, posterLines(k, 'title', 2), 'Field Day 2027', {
      ...posterType(k, 'title'),
      textAlignY: 'top',
    }),
    ...EVENT_FACTS.flatMap(([label, value], i) =>
      labelledFact(k, W - cw, top + i * u * 14, cw, label, value),
    ),
    hairline(k, 0, footY, tw),
    footLine(k, 0, footY + u * 2, tw, H - footY - u * 2, 'A day on the roofs with 200 inspectors'),
    pill(k, W - cw, H - u * PILL_H, 'FREE ENTRY'),
  ];
}

/** Quote Card: an accent field to every edge; a huge quote mark hanging in a column of its own at the left, the words
 *  in bold near white beside it, and a near-white rule over who said it and where to find you. */
export function quoteCardSlide(k: Kit): Element[] {
  const { width: W, height: H } = k.box;
  const { u, bleed: b } = k;
  const markW = u * (narrowSlide(k) ? QUOTE_MARK_COLUMN[1] : QUOTE_MARK_COLUMN[0]);
  const mark = posterFigure(k, 0, 0, markW, '“', 'mark');
  const whoY = H - u * 13;
  const quoteX = markW + u * 3;
  return [
    accentField(k, -b, -b, W + 2 * b, H + 2 * b),
    onAccent(mark),
    onAccent(
      k.text(
        quoteX,
        u * 3,
        W * 0.92 - quoteX,
        whoY - u * 8,
        'I finish the report before I’ve left the roof.',
        { ...posterType(k, 'quote'), textAlignY: 'top' },
      ),
    ),
    onAccentRule(k, 0, whoY - u * 3, W),
    onAccent(
      k.text(0, whoY, W * 0.6, u * 6.5, 'Dev Patel', {
        ...slideType(k, 3.8),
        textBold: true,
        textAlignY: 'bottom',
      }),
    ),
    onAccentQuiet(
      k.text(0, whoY + u * 6.5, W * 0.6, H - whoY - u * 6.5, 'Roof inspector, Harrogate', {
        ...slideType(k, 3),
        textAlignY: 'bottom',
      }),
    ),
    onAccentQuiet(
      k.text(W * 0.62, whoY, W * 0.38, H - whoY, '@fieldworkapp', {
        ...slideType(k, 3),
        textBold: true,
        textAlignX: 'right',
        textAlignY: 'bottom',
      }),
    ),
  ];
}

/** Launch Poster: an Out Now pill, the date and where to get it across the top over a hairline; a line on what it is;
 *  and the name set colossal at the foot, the room above it open, a line for each word where it takes two. */
export function launchPosterSlide(k: Kit): Element[] {
  const { width: W, height: H } = k.box;
  const { u } = k;
  const out = pill(k, 0, 0, 'OUT NOW');
  const nameH = posterLines(k, 'name', 2);
  const ruleY = u * (PILL_H + 4);
  const lineW = narrowSlide(k) ? W * 0.8 : W * 0.56;
  return [
    out,
    muted({
      ...eyebrow(k, out.width + u * 4, 0, u * 40, '3 MARCH 2027'),
      height: Math.round(u * PILL_H),
      textAlignY: 'middle' as const,
    }),
    k.text(W - u * 52, 0, u * 52, u * PILL_H, 'fieldwork.app/go', {
      ...slideType(k, 3.2),
      textBold: true,
      textAlignX: 'right',
      textAlignY: 'middle',
    }),
    muted(
      k.text(
        0,
        ruleY + u * 4,
        lineW,
        H - nameH - ruleY - u * 8,
        'The rugged tablet that files the report before you leave the roof.',
        { ...slideType(k, 4.4), textAlignY: 'top' },
      ),
    ),
    hairline(k, 0, ruleY, W),
    // Held to the foot: a one-word name sits on the foot line, a longer one wraps upward into the room.
    k.text(0, H - nameH, W, nameH, 'Fieldwork Go', {
      ...posterType(k, 'name'),
      textAlignY: 'bottom',
    }),
  ];
}

/** Social Post: an accent field filling the square at the slide's middle, top edge to bottom edge, holding the series
 *  and its place, the post, a line and the address; outside it, on a 16:9 slide, the series' name and the account on
 *  the left and the count and what comes next on the right, quieter. A 4:3 slide has no room beside the square. */
export function socialPostSlide(k: Kit): Element[] {
  const { width: W, height: H } = k.box;
  const { u, bleed: b } = k;
  const side = H + 2 * b;
  const sx = (W - H) / 2 - b;
  const x = sx + b;
  const w = H;
  const postH = posterLines(k, 'post', 4);
  const sw = sx - u * 3;
  const sides =
    sw >= u * 20
      ? [
          muted(eyebrow(k, 0, 0, sw, 'FIELD NOTES')),
          muted(
            k.text(0, H - u * 6, sw, u * 6, '@fieldworkapp', {
              ...slideType(k, 2.6),
              textBold: true,
              textAlignY: 'bottom',
            }),
          ),
          muted({ ...eyebrow(k, W - sw, 0, sw, '03 / 05'), textAlignX: 'right' as const }),
          muted(
            k.text(W - sw, H - u * 6, sw, u * 6, 'Swipe for tip 4', {
              ...slideType(k, 2.6),
              textAlignX: 'right',
              textAlignY: 'bottom',
            }),
          ),
        ]
      : [];
  return [
    accentField(k, sx, -b, side, side),
    onAccentQuiet(eyebrow(k, x, 0, w, 'TIP 3 OF 5')),
    onAccent(
      k.text(x, u * 13, w, postH, 'Photograph the defect before you touch it.', {
        ...posterType(k, 'post'),
        textAlignY: 'top',
      }),
    ),
    onAccentQuiet(
      k.text(x, u * 15 + postH, w, u * 12, 'Before the ladder moves, the photo is your proof.', {
        ...slideType(k, 3.6),
        textAlignY: 'top',
      }),
    ),
    onAccent(
      k.text(x, H - u * 6, w, u * 6, 'fieldwork.app', {
        ...slideType(k, 3),
        textBold: true,
        textAlignY: 'bottom',
      }),
    ),
    ...sides,
  ];
}

const EVENT_CARD_FACTS = [
  ['When', '9:00 to 17:30'],
  ['Where', 'Tetley, Leeds'],
] as const;

/** Event Card: an accent field from the left edge holding Save the Date, the day set huge, the month and the weekday;
 *  beside it an eyebrow, the event's name, two labelled facts between hairlines, a quiet line and how to book. */
export function eventCardSlide(k: Kit): Element[] {
  const { width: W, height: H } = k.box;
  const { u, bleed: b } = k;
  const fw = narrowSlide(k) ? 44 * u : 60 * u;
  const inner = fw - u * 4;
  const day = posterFigure(k, 0, u * 10, inner, '14', 'day');
  const monthY = u * 10 + day.height;
  const x = fw + u * 8;
  const w = W - x;
  const half = (w - u * 4) / 2;
  const book = pill(k, x, H - u * PILL_H, 'Book at fieldwork.app/day');
  const titleH = posterLines(k, 'event', 2);
  const factsY = u * 9 + titleH + u * 7;
  return [
    accentField(k, -b, -b, fw + b, H + 2 * b),
    onAccentQuiet(eyebrow(k, 0, 0, inner, 'SAVE THE DATE')),
    onAccent(day),
    onAccent(
      k.text(0, monthY, inner, posterLines(k, 'month', 1), 'May', {
        ...posterType(k, 'month'),
        textAlignY: 'top',
      }),
    ),
    onAccentQuiet(
      k.text(0, H - u * 6, inner, u * 6, 'Friday · 2027', {
        ...slideType(k, 3.2),
        textBold: true,
        textAlignY: 'bottom',
      }),
    ),
    muted(eyebrow(k, x, 0, w, 'FIELDWORK’S ANNUAL GATHERING')),
    // Set over two lines, its name and its year, so the name holds the column.
    k.text(x, u * 9, w, titleH, 'Field Day 2027', { ...posterType(k, 'event'), textAlignY: 'top' }),
    hairline(k, x, factsY - u * 4, w),
    ...EVENT_CARD_FACTS.flatMap(([label, value], i) =>
      labelledFact(k, x + i * (half + u * 4), factsY, half, label, value),
    ),
    hairline(k, x, factsY + u * 16, w),
    muted(
      k.text(
        x,
        factsY + u * 20,
        w,
        u * 12,
        'Talks, live roof demos and the 2027 roadmap, with lunch on us.',
        {
          ...slideType(k, 3.4),
          textAlignY: 'top',
        },
      ),
    ),
    book,
  ];
}

type PosterLayout = {
  id: PosterSlideLayoutId;
  category: LayoutCategoryId;
  label: string;
  description: string;
  whenToUse: string;
  build: (box: LayoutBox) => Element[];
};

const poster = (
  id: PosterSlideLayoutId,
  label: string,
  description: string,
  whenToUse: string,
  build: (k: Kit) => Element[],
): PosterLayout => ({
  id,
  category: 'media',
  label,
  description,
  whenToUse,
  build: (b) => build(kit(b)),
});

// Filed under Media after the photo slides. Each description says what the layout is; its whenToUse, one tight line
// (the draft's layout ask lists a whole category at once), when to reach for it, when not to, and what to fill in.
export const POSTER_SLIDE_LAYOUTS: readonly PosterLayout[] = [
  poster(
    'slide-poster-headline',
    'Headline Poster',
    'One line set at poster size edge to edge, a header line and a sign-off',
    'A campaign line as the page. Not to explain (Key Takeaway). Fill the line (under 8 words).',
    headlinePosterSlide,
  ),
  poster(
    'slide-poster-number',
    'Number Poster',
    'One figure huge on an accent field, what it means beside it',
    'A figure to share. Not how it moved (Big Number). Fill the figure, its sentence, the source.',
    numberPosterSlide,
  ),
  poster(
    'slide-poster-picture',
    'Picture Poster',
    'A picture across the top, a title at poster size and two facts under it',
    'An event or show poster. Not a photo to caption (Full Bleed Photo). Fill title, when, where.',
    picturePosterSlide,
  ),
  poster(
    'slide-quote-card',
    'Quote Card',
    'Words in near white on an accent field, a huge quote mark, who said it',
    'A quote to post. Not one cited in a talk (Quote). Fill the words (under 20), name, role.',
    quoteCardSlide,
  ),
  poster(
    'slide-poster-launch',
    'Launch Poster',
    'A name set colossal along the foot, an Out Now pill, the date and a line',
    'Something out now. Not news told to a room (Announcement). Fill name, date, line, address.',
    launchPosterSlide,
  ),
  poster(
    'slide-social-post',
    'Social Post',
    'A post on an accent square at the middle, a square crop being the post',
    'One post of a series. Not a talk point (Key Takeaway). Fill the post (under 10 words), a line.',
    socialPostSlide,
  ),
  poster(
    'slide-event-card',
    'Event Card',
    'The day set huge on an accent field, the event, when, where and how to book',
    'Save the date. Not a day’s timetable (Schedule). Fill day, month, event, when, where, booking.',
    eventCardSlide,
  ),
];
