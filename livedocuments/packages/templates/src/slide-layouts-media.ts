// The Media slide layouts (docs/specs/007-editor/pages-mode.md "Slide layouts", Media; Work Tracker 1732): the slides
// a picture leads, each built for one picture job (one photo, a photo explained, a set, a product, a screen, a change,
// a sequence). Pure builders on the slide kit, in units of the slide's height, so a 16:9 slide (178 units wide) and a
// 4:3 one (133) both fit; display type steps down on the narrower slide. Pictures are the kit's frames, empty when
// placed (the gallery tile draws its sample landscapes in them); a picture set to the slide's edges reaches exactly its
// bleed. Words set over a picture carry their own near-white ink on a dark scrim of their own, so they read on any
// picture in any theme. Sample words tell one story: Fieldwork's site inspectors and their new tablet.
import type { Element, ShapeElement, TextElement } from '@livedocuments/document';
import { kit, type Kit, type LayoutBox } from './page-layout-kit';
import {
  accentShape,
  bleedImage,
  card,
  columns,
  display,
  eyebrow,
  faceClear,
  hairline,
  labelledFact,
  labelPx,
  muted,
  narrowSlide,
  slideType,
} from './slide-layout-kit';
import type { LayoutCategoryId } from './layout-categories';

export type MediaSlideLayoutId =
  | 'slide-full-bleed-photo'
  | 'slide-photo-words'
  | 'slide-photo-gallery'
  | 'slide-product-shot'
  | 'slide-screenshot'
  | 'slide-before-after'
  | 'slide-photo-story';

// The scrim under words set over a picture, and their ink: near white, not white, since a view re-inks a colour equal
// to one its theme painted (a theme's white paper) into the dark half, which would sink the words into the scrim.
const SCRIM = '#0b1220';
const SCRIM_OPACITY = 0.72;
const ON_SCRIM = '#fbfcfd';
// A screenshot's window frame and the dots in its bar: a device's own slate, the same on a light page and a dark one.
const FRAME = '#1e293b';
const FRAME_DOT = '#64748b';

/** A title at display size held to the top of its box, so longer words wrap and then shrink to fit. */
function displayText(
  k: Kit,
  x: number,
  y: number,
  w: number,
  h: number,
  label: string,
  [wide, narrow]: readonly [number, number],
  extra: Partial<TextElement> = {},
): Element {
  return k.text(x, y, w, h, label, { ...display(k, wide, narrow), textAlignY: 'top', ...extra });
}

/** A dark scrim: a shape of its own colour, part see-through, nothing on it (the words are set over it). */
function scrim(
  k: Kit,
  x: number,
  y: number,
  w: number,
  h: number,
  borderRadius: ShapeElement['borderRadius'],
): Element {
  return k.shape('square', x, y, w, h, {
    label: '',
    fillColor: SCRIM,
    strokeColor: 'transparent',
    strokeWidth: 'none',
    opacity: SCRIM_OPACITY,
    borderRadius,
  });
}

/** Words on a scrim chip: the chip, then its words centred in the scrim's own ink. */
function scrimChip(k: Kit, x: number, y: number, w: number, h: number, label: string): Element[] {
  return [
    scrim(k, x, y, w, h, 'full'),
    k.text(x, y, w, h, label, {
      ...slideType(k, 2.6),
      textBold: true,
      textColor: ON_SCRIM,
      textAlignX: 'center',
      textAlignY: 'middle',
    }),
  ];
}

// A caption strip's inset from its picture's edges and its height, in units.
const CAPTION_INSET = 2.2;
const CAPTION_STRIP = 7;

/** A caption along a picture's foot (the picture at `x`, `y`, `w`, `h`): a scrim strip inset from its edges, the
 *  caption in the scrim's ink. */
function captionStrip(
  k: Kit,
  x: number,
  y: number,
  w: number,
  h: number,
  label: string,
): Element[] {
  const { u } = k;
  const inset = u * CAPTION_INSET;
  const stripH = u * CAPTION_STRIP;
  const top = y + h - inset - stripH;
  return [
    scrim(k, x + inset, top, w - 2 * inset, stripH, 'md'),
    k.text(x + inset + u * 2.5, top, w - 2 * inset - u * 5, stripH, label, {
      ...slideType(k, 2.7),
      textBold: true,
      textColor: ON_SCRIM,
      textAlignY: 'middle',
    }),
  ];
}

/** An eyebrow in the quieter ink over a one-line title: the head the gallery, story and comparison slides share. */
function head(k: Kit, kicker: string, title: string): Element[] {
  const { width: W } = k.box;
  const { u } = k;
  return [
    muted(eyebrow(k, 0, 0, W, kicker)),
    displayText(k, 0, u * 7.5, W, u * 16, title, [7.2, 5.8]),
  ];
}

/** Full Bleed Photo: the picture to the slide's edges; a scrim panel from the lower left edge holding the place and
 *  date, the headline and a line; the credit on a chip at the top right. */
export function fullBleedPhotoSlide(k: Kit): Element[] {
  const { width: W, height: H } = k.box;
  const { u, bleed: b } = k;
  const panelW = narrowSlide(k) ? W * 0.8 : W * 0.56;
  const panelTop = H - u * 46;
  const w = panelW - u * 8;
  const onScrim = { textColor: ON_SCRIM } as const;
  const chipW = narrowSlide(k) ? u * 40 : u * 46;
  const chipH = u * 6.5;
  // The empty frame's face sits clear of the panel and the credit: beside the panel on a wide slide, above it on a
  // narrow one, where the panel takes most of the width.
  const face = narrowSlide(k)
    ? ([0, chipH + u * 2, W, panelTop - chipH - u * 4] as const)
    : ([panelW + u * 2, chipH + u * 2, W - panelW - u * 2, H - chipH - u * 4] as const);
  return [
    faceClear(k, bleedImage(k, -b, -b, W + 2 * b, H + 2 * b), ...face),
    scrim(k, -b, panelTop, panelW + b, H - panelTop + b, 'none'),
    muted({ ...eyebrow(k, 0, panelTop + u * 4, w, 'HARROGATE · 9 MARCH 2027'), ...onScrim }),
    displayText(
      k,
      0,
      panelTop + u * 13,
      w,
      u * 21,
      'The roof where the redesign began',
      [8.4, 7],
      onScrim,
    ),
    muted(
      k.text(
        0,
        panelTop + u * 35,
        w,
        u * 9,
        'Three clipboards, two hours of rework and one idea.',
        {
          ...slideType(k, 3.6),
          ...onScrim,
        },
      ),
    ),
    ...scrimChip(k, W - chipW, 0, chipW, chipH, 'Photo: Amara Nwosu'),
  ];
}

const VISIT_FACTS = [
  ['Where', 'Harrogate'],
  ['When', '9 March'],
  ['Who', 'Dev Patel'],
] as const;

/** Photo and Words: the picture filling the left two-fifths to the slide's edges; beside it an eyebrow, the title, a
 *  paragraph, and three labelled facts over a hairline at the foot. */
export function photoWordsSlide(k: Kit): Element[] {
  const { width: W, height: H } = k.box;
  const { u, bleed: b } = k;
  const picW = W * 0.42;
  const x = picW + u * 9;
  const w = W - x;
  const factsTop = H - u * 12;
  return [
    bleedImage(k, -b, -b, picW + b, H + 2 * b),
    muted(eyebrow(k, x, 0, w, 'SITE VISIT 3 OF 12')),
    displayText(k, x, u * 9, w, u * 31, 'Inspectors still carry three clipboards', [8.4, 6.8]),
    muted(
      k.text(
        x,
        u * 42,
        w,
        u * 30,
        'On every roof we visited, notes were written twice: once on paper, then again in the office that evening.',
        slideType(k, 3.8),
      ),
    ),
    hairline(k, x, factsTop - u * 5, w),
    ...columns(w, VISIT_FACTS.length, u * 4).flatMap(({ at, size }, i) => {
      const [label, value] = VISIT_FACTS[i]!;
      return labelledFact(k, x + at, factsTop, size, label, value);
    }),
  ];
}

const GALLERY = ['1  Roof survey, Harrogate', '2  Plant room, York', '3  Sign-off, Leeds'] as const;

/** Photo Gallery: an eyebrow and a title; one large picture and two stacked beside it, each with a numbered caption
 *  on a scrim strip along its foot. */
export function photoGallerySlide(k: Kit): Element[] {
  const { width: W, height: H } = k.box;
  const { u } = k;
  const top = u * 27;
  const gap = u * 2.5;
  const bigW = (W - gap) * 0.6;
  const smallX = bigW + gap;
  const smallW = W - smallX;
  const smallH = (H - top - gap) / 2;
  const frames = [
    [0, top, bigW, H - top],
    [smallX, top, smallW, smallH],
    [smallX, top + smallH + gap, smallW, smallH],
  ] as const;
  return [
    ...head(k, 'FIELD WEEK · THREE SITES', 'What a week on site looks like'),
    // Each empty frame's face sits above its caption strip.
    ...frames.map(([x, y, w, h]) =>
      faceClear(k, k.image(x, y, w, h), x, y, w, h - u * (CAPTION_INSET + CAPTION_STRIP + 1)),
    ),
    ...frames.flatMap(([x, y, w, h], i) => captionStrip(k, x, y, w, h, GALLERY[i]!)),
  ];
}

const SPECS = [
  ['Battery', '14 h'],
  ['Weight', '540 g'],
  ['From', '£349'],
] as const;

/** Product Shot: what is new in an accent pill, the product's name set huge, a pitch and three labelled specs over a
 *  hairline; the product's picture fitted whole on a soft panel on the right. */
export function productShotSlide(k: Kit): Element[] {
  const { width: W, height: H } = k.box;
  const { u } = k;
  const colW = narrowSlide(k) ? W * 0.5 : W * 0.46;
  const panelX = colW + u * 8;
  const panelW = W - panelX;
  const news = 'NEW · SPRING 2027';
  const factsTop = H - u * 12;
  const inset = 0.14;
  return [
    accentShape(k, 'square', 0, 0, u * (7 + news.length * 1.75), u * 7.5, {
      label: news,
      borderRadius: 'full',
      strokeWidth: 'none',
      textBold: true,
      textSize: labelPx(k, 2.7),
    }),
    displayText(k, 0, u * 14, colW, u * 17, 'Fieldwork Go', [11, 8.5]),
    muted(
      k.text(
        0,
        u * 33,
        colW,
        u * 26,
        'A rugged tablet that turns a site visit into a finished report before you leave the roof.',
        slideType(k, 4),
      ),
    ),
    hairline(k, 0, factsTop - u * 5, colW),
    ...columns(colW, SPECS.length, u * 4).flatMap(({ at, size }, i) => {
      const [label, value] = SPECS[i]!;
      return labelledFact(k, at, factsTop, size, label, value);
    }),
    card(k, panelX, 0, panelW, H),
    {
      ...k.image(panelX + panelW * inset, H * inset, panelW * (1 - 2 * inset), H * (1 - 2 * inset)),
      objectFit: 'contain' as const,
    },
  ];
}

/** Screenshot: an eyebrow and the title, centred; a window frame in its own slate rising from the slide's foot,
 *  holding the screenshot, its foot running to the slide's bottom edge. */
export function screenshotSlide(k: Kit): Element[] {
  const { width: W, height: H } = k.box;
  const { u, bleed: b } = k;
  const centred = { textAlignX: 'center' } as const;
  const fx = narrowSlide(k) ? u * 5 : W * 0.1;
  const fw = W - 2 * fx;
  const fy = u * 29;
  const frameH = H + b - fy;
  const bar = u * 6;
  const dot = u * 1.6;
  const frame = (y: number, h: number, borderRadius: ShapeElement['borderRadius']) =>
    k.shape('square', fx, y, fw, h, {
      label: '',
      fillColor: FRAME,
      strokeColor: 'transparent',
      strokeWidth: 'none',
      borderRadius,
    });
  return [
    muted({ ...eyebrow(k, 0, 0, W, 'WHAT’S NEW IN FIELDWORK 4.2'), ...centred }),
    displayText(
      k,
      W * 0.06,
      u * 8,
      W * 0.88,
      u * 19,
      'Reports that write themselves on site',
      [7.2, 5.8],
      centred,
    ),
    // Rounded at the top, inside the margins; a square-cornered part from under its bar runs on to the slide's edge, so
    // only the top corners round.
    frame(fy, H - fy, 'lg'),
    frame(fy + bar * 2, frameH - bar * 2, 'none'),
    ...[0, 1, 2].map((i) =>
      k.shape('circle', fx + u * 3 + i * u * 2.8, fy + (bar - dot) / 2, dot, dot, {
        label: '',
        fillColor: FRAME_DOT,
        strokeColor: 'transparent',
        strokeWidth: 'none',
      }),
    ),
    bleedImage(k, fx + u * 1.5, fy + bar, fw - u * 3, frameH - bar),
  ];
}

const RESULTS = [
  ['9', 'days from storm damage to sign-off'],
  ['£18,400', 'of a £19,000 budget'],
  ['0', 'leaks in the March storms'],
] as const;

/** Before and After: an eyebrow and the title; two pictures of equal size, a Before label on a scrim pill and an
 *  After label on an accent pill; three results over a hairline at the foot. */
export function beforeAfterSlide(k: Kit): Element[] {
  const { width: W, height: H } = k.box;
  const { u } = k;
  const top = u * 27;
  // A narrow (4:3) slide's results take two lines, so its foot starts higher.
  const captionH = narrowSlide(k) ? u * 8 : u * 6;
  const footTop = H - u * 9 - captionH;
  const picH = footTop - u * 6 - top;
  const pill = { w: u * 19, h: u * 6.5, inset: u * 2.5 };
  const [before, after] = columns(W, 2, u * 2.5);
  return [
    ...head(k, 'ROOF REPAIR · HOLLY ROAD, HARROGATE', 'Nine days from storm damage to sign-off'),
    k.image(before!.at, top, before!.size, picH),
    k.image(after!.at, top, after!.size, picH),
    ...scrimChip(k, before!.at + pill.inset, top + pill.inset, pill.w, pill.h, 'BEFORE'),
    accentShape(k, 'square', after!.at + pill.inset, top + pill.inset, pill.w, pill.h, {
      label: 'AFTER',
      borderRadius: 'full',
      strokeWidth: 'none',
      textBold: true,
      textSize: labelPx(k, 2.6),
    }),
    hairline(k, 0, footTop - u * 3, W),
    ...columns(W, RESULTS.length, u * 4).flatMap(({ at, size }, i) => {
      const [figure, caption] = RESULTS[i]!;
      return [
        k.text(at, footTop, size, u * 8, figure, { ...display(k, 6.4, 5.2), textAlignY: 'top' }),
        muted(k.text(at, footTop + u * 9, size, captionH, caption, slideType(k, 2.9))),
      ];
    }),
  ];
}

const MOMENTS = [
  ['8:10', 'Arrive and walk every slope of the roof'],
  ['9:40', 'Photos tagged to each defect as they are taken'],
  ['11:05', 'Report signed by the owner before leaving'],
] as const;

/** Photo Story: an eyebrow and the title; three pictures in a row over a hairline rail, an accent dot on the rail
 *  under each, its time in bold and a caption. */
export function photoStorySlide(k: Kit): Element[] {
  const { width: W, height: H } = k.box;
  const { u } = k;
  const top = u * 27;
  const railY = u * 70;
  const d = u * 2.6;
  const cols = columns(W, MOMENTS.length, u * 4);
  return [
    ...head(k, 'ONE INSPECTION, START TO FINISH', 'A morning on the Harrogate roof'),
    ...cols.map(({ at, size }) => k.image(at, top, size, railY - u * 7 - top)),
    hairline(k, 0, railY, W),
    ...cols.flatMap(({ at, size }, i) => {
      const [time, caption] = MOMENTS[i]!;
      return [
        accentShape(k, 'circle', at, railY - d / 2, d, d, { strokeWidth: 'none' }),
        k.text(at, railY + u * 4, size, u * 6.5, time, { ...slideType(k, 4.2), textBold: true }),
        muted(k.text(at, railY + u * 11.5, size, H - railY - u * 11.5, caption, slideType(k, 3.3))),
      ];
    }),
  ];
}

type MediaLayout = {
  id: MediaSlideLayoutId;
  category: LayoutCategoryId;
  label: string;
  description: string;
  whenToUse: string;
  build: (box: LayoutBox) => Element[];
};

const media = (
  id: MediaSlideLayoutId,
  label: string,
  description: string,
  whenToUse: string,
  build: (k: Kit) => Element[],
): MediaLayout => ({
  id,
  category: 'media',
  label,
  description,
  whenToUse,
  build: (b) => build(kit(b)),
});

// Each description says what the layout is, its whenToUse when to reach for it, when not to, and what to fill in.
export const MEDIA_SLIDE_LAYOUTS: readonly MediaLayout[] = [
  media(
    'slide-full-bleed-photo',
    'Full Bleed Photo',
    'One photo filling the slide to its edges, a headline and a line on a dark panel, and a credit',
    'One strong photo makes the point: a place, a moment, a mood. Not when it needs explaining (Photo and Words). Fill the headline (under 8 words), a line, the place and date, and a short credit.',
    fullBleedPhotoSlide,
  ),
  media(
    'slide-photo-words',
    'Photo and Words',
    'A photo filling the left two-fifths, the title, a paragraph and three labelled facts beside it',
    'Says what one photo shows, in a few sentences. Not for several photos (Photo Gallery). Fill the title (under 8 words), a paragraph of one or two sentences, the eyebrow, and three facts (where, when, who).',
    photoWordsSlide,
  ),
  media(
    'slide-photo-gallery',
    'Photo Gallery',
    'One large photo and two smaller beside it, each with a numbered caption, under a title',
    'Three related photos of one subject, each named. Not for photos in time order (Photo Story) or a change (Before and After). Fill the title (one line), the eyebrow and three short captions.',
    photoGallerySlide,
  ),
  media(
    'slide-product-shot',
    'Product Shot',
    "A product's name set huge, a pitch and three specs, its picture whole on a soft panel",
    'One physical product to launch or sell. Not for a software screen (Screenshot). Fill the name (1 to 3 words), a one-sentence pitch, the pill, and three specs as a label and a short figure (14 h, £349).',
    productShotSlide,
  ),
  media(
    'slide-screenshot',
    'Screenshot',
    'A centred title over a screenshot in a window frame rising from the foot of the slide',
    'A software screen, a page or a feature in a release. Not for a physical product (Product Shot) or a screen whose parts need notes (Walkthrough). Fill the title (under 10 words) and the eyebrow.',
    screenshotSlide,
  ),
  media(
    'slide-before-after',
    'Before and After',
    'Two photos side by side labelled Before and After, and three results under them',
    'Two states of one place or thing: a repair, a redesign, a clean-up. Not for two options to choose between (Detail). Fill the title (one line), the eyebrow, the two labels, and three results as a figure and a caption naming its unit.',
    beforeAfterSlide,
  ),
  media(
    'slide-photo-story',
    'Photo Story',
    'Three photos in a row along a rail, a time and a caption under each',
    'What happened in order, one photo per moment: a day, a visit, a process. Not for photos with no order (Photo Gallery). Fill the title (one line), the eyebrow, three times, and a caption of under 10 words each.',
    photoStorySlide,
  ),
];
