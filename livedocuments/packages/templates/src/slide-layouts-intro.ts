// The Intro slide layouts (docs/specs/007-editor/pages-mode.md "Slide layouts", Intro; Work Tracker 1728): the slides
// that open a deck or a part of it, each built for one opening job and led by one thing (the title, the speaker's
// face, the question). Pure builders on the slide kit, in units of the slide's height, so a 16:9 slide (178 units
// wide) and a 4:3 one (133) both fit; type steps down on the narrower slide so a title keeps its lines. Colours are the
// theme's: the quieter ink is the theme's own at MUTED_INK, the accent a shape bound to the Bold preset, so a theme
// change or a dark page re-inks every part. Sample words tell one story: Maya Okafor opening Fieldwork's 2027
// product summit.
import type { Element } from '@livedocuments/document';
import { kit, type Kit, type LayoutBox } from './page-layout-kit';
import {
  accentShape,
  card,
  columns,
  eyebrow,
  hairline,
  headerLine,
  labelledFact,
  labelPx,
  muted,
  slideType,
} from './slide-layout-kit';
import type { LayoutCategoryId } from './layout-categories';

export type IntroSlideLayoutId =
  | 'slide-cover'
  | 'slide-cover-photo'
  | 'slide-keynote-opener'
  | 'slide-speaker-intro'
  | 'slide-opening-question'
  | 'slide-section-opener'
  | 'slide-meeting-purpose';

// A slide narrower than this many units (a 4:3 one) sets its display type a step smaller.
const NARROW_UNITS = 150;
// A caption set over a picture: its own colours on a scrim of its own, so it reads on any picture in any theme.
const SCRIM = '#0b1220';
const SCRIM_OPACITY = 0.72;
// Near white, not white: a view re-inks a colour equal to one its theme painted (a theme's white paper) into the dark
// half, which would sink the caption into its own scrim on a dark page.
const ON_SCRIM = '#fbfcfd';

/** Display type `wide` units tall on a 16:9 slide, `narrow` on a 4:3 one. */
function display(k: Kit, wide: number, narrow: number) {
  return { ...slideType(k, k.box.width / k.u < NARROW_UNITS ? narrow : wide), textBold: true };
}

/** A title set over lines at display size, held to the top of its box, so longer words wrap and then shrink to fit
 *  rather than spilling (a headline fitted to one line would shrink a two-line title to a whisper). */
function displayTitle(
  k: Kit,
  x: number,
  y: number,
  w: number,
  h: number,
  label: string,
  wide: number,
  narrow: number,
): Element {
  return k.text(x, y, w, h, label, { ...display(k, wide, narrow), textAlignY: 'top' });
}

/** The lead under a title: the quieter ink, a size a room reads. */
function lead(k: Kit, x: number, y: number, w: number, h: number, label: string): Element {
  return muted(k.text(x, y, w, h, label, slideType(k, 4.2)));
}

/** Cover: a header line and hairline, the title set huge, a muted lead, and three labelled facts over a hairline. */
export function coverSlide(k: Kit): Element[] {
  const { width: W, height: H } = k.box;
  const { u } = k;
  const factsTop = H - u * 12;
  return [
    ...headerLine(k, 'FIELDWORK · PRODUCT SUMMIT 2027', '14 JANUARY 2027'),
    displayTitle(k, 0, u * 16, W * 0.86, u * 42, 'Onboarding that sells itself', 15, 11.5),
    lead(
      k,
      0,
      u * 60,
      W * 0.62,
      u * 16,
      'Three bets for 2027, and the one number that tells us each is working.',
    ),
    hairline(k, 0, factsTop - u * 5, W),
    ...columns(W, 4, u * 4)
      .slice(0, 3)
      .flatMap(({ at, size }, i) => {
        const [label, value] = (
          [
            ['Presented by', 'Maya Okafor'],
            ['Role', 'Head of Product'],
            ['Length', '25 minutes'],
          ] as const
        )[i]!;
        return labelledFact(k, at, factsTop, size, label, value);
      }),
  ];
}

/** Photo Cover: the words down the left, a tall picture inset on the right with a caption chip naming it. */
export function coverPhotoSlide(k: Kit): Element[] {
  const { width: W, height: H } = k.box;
  const { u } = k;
  const picW = W * 0.4;
  const picX = W - picW;
  const textW = picX - u * 8;
  const caption = 'Customer workshop, Leeds';
  const chipH = u * 7;
  const chipW = Math.min(picW - u * 6, u * (6 + caption.length * 1.55));
  const factsTop = H - u * 12;
  return [
    muted(eyebrow(k, 0, 0, textW, 'FIELDWORK · PRODUCT SUMMIT')),
    displayTitle(k, 0, u * 12, textW, u * 40, 'Onboarding that sells itself', 11.5, 9),
    lead(k, 0, u * 55, textW, u * 18, 'Three bets for 2027, and how we will know each is working.'),
    ...labelledFact(k, 0, factsTop, textW / 2 - u * 2, 'Presented by', 'Maya Okafor'),
    ...labelledFact(k, textW / 2, factsTop, textW / 2, 'Date', '14 January 2027'),
    k.image(picX, 0, picW, H),
    k.shape('square', picX + u * 3, H - u * 3 - chipH, chipW, chipH, {
      label: '',
      fillColor: SCRIM,
      strokeColor: 'transparent',
      opacity: SCRIM_OPACITY,
      borderRadius: 'full',
    }),
    k.text(picX + u * 3, H - u * 3 - chipH, chipW, chipH, caption, {
      ...slideType(k, 2.7),
      textBold: true,
      textColor: ON_SCRIM,
      textAlignX: 'center',
      textAlignY: 'middle',
    }),
  ];
}

/** Keynote Opener: the event in an accent pill, the title as large as the slide takes, and the speaker at the foot. */
export function keynoteOpenerSlide(k: Kit): Element[] {
  const { width: W, height: H } = k.box;
  const { u } = k;
  const event = 'PRODUCT SUMMIT 2027';
  const pillH = u * 7.5;
  const photo = u * 13;
  const footY = H - photo;
  // The speaker's name and role, clear of the venue and date set against the right edge.
  const nameW = W * 0.55 - photo - u * 8;
  return [
    accentShape(k, 'square', 0, 0, u * (7 + event.length * 1.75), pillH, {
      label: event,
      borderRadius: 'full',
      textBold: true,
      textSize: labelPx(k, 2.7),
    }),
    displayTitle(k, 0, u * 18, W * 0.94, u * 56, 'The next ten years of onboarding', 17, 13),
    hairline(k, 0, footY - u * 5, W),
    { ...k.image(0, footY, photo, photo), borderRadius: 'full' as const },
    k.text(photo + u * 4, footY, nameW, u * 7, 'Maya Okafor', {
      ...slideType(k, 3.8),
      textBold: true,
      textAlignY: 'bottom',
    }),
    muted(
      k.text(photo + u * 4, footY + u * 7.5, nameW, u * 5.5, 'Head of Product, Fieldwork', {
        ...slideType(k, 3.2),
      }),
    ),
    muted(
      k.text(W * 0.55, footY, W * 0.45, photo, 'Leeds · 14 January 2027', {
        ...slideType(k, 3.2),
        textAlignX: 'right',
        textAlignY: 'middle',
      }),
    ),
  ];
}

const CREDENTIALS = [
  ['12', 'years building products'],
  ['3', 'launches past 1M users'],
  ['40+', 'talks given'],
] as const;

/** Speaker Intro: a tall portrait, then the name set large, the role, a short bio and three credentials as figures. */
export function speakerIntroSlide(k: Kit): Element[] {
  const { width: W, height: H } = k.box;
  const { u } = k;
  const picW = W * 0.34;
  const x = picW + u * 9;
  const w = W - x;
  const figTop = H - u * 19;
  return [
    k.image(0, 0, picW, H),
    muted(eyebrow(k, x, 0, w, 'YOUR SPEAKER')),
    displayTitle(k, x, u * 8, w, u * 14, 'Maya Okafor', 11, 9),
    lead(k, x, u * 23, w, u * 10.5, 'Head of Product, Fieldwork'),
    k.text(
      x,
      u * 37,
      w,
      u * 24,
      'Twelve years making software people pick up without a manual, first at Ledger, now leading product at Fieldwork.',
      slideType(k, 3.7),
    ),
    hairline(k, x, figTop - u * 5, w),
    ...columns(w, CREDENTIALS.length, u * 4).flatMap(({ at, size }, i) => {
      const [figure, caption] = CREDENTIALS[i]!;
      return [
        k.text(x + at, figTop, size, u * 10, figure, { ...display(k, 8, 6.5), textAlignY: 'top' }),
        muted(k.text(x + at, figTop + u * 11, size, u * 8, caption, slideType(k, 2.9))),
      ];
    }),
  ];
}

const ANSWERS = ['Under a day', 'About a week', 'Over a month'] as const;

/** Opening Question: the question set very large on the left, three answers to vote on down the right. */
export function openingQuestionSlide(k: Kit): Element[] {
  const { width: W, height: H } = k.box;
  const { u } = k;
  const listX = W * 0.58;
  const listW = W - listX;
  const qW = listX - u * 8;
  const gap = u * 4;
  const rowH = (H - gap * (ANSWERS.length - 1)) / ANSWERS.length;
  const d = Math.min(u * 11, rowH * 0.5);
  return [
    muted(eyebrow(k, 0, 0, qW, 'BEFORE WE START')),
    displayTitle(
      k,
      0,
      u * 9,
      qW,
      u * 70,
      'How long does a new customer take to see value?',
      11.5,
      8.5,
    ),
    muted(
      k.text(0, H - u * 6, qW, u * 6, 'Raise a hand for your answer.', {
        ...slideType(k, 3.2),
        textAlignY: 'bottom',
      }),
    ),
    ...ANSWERS.flatMap((answer, i) => {
      const y = i * (rowH + gap);
      const pad = u * 4;
      return [
        card(k, listX, y, listW, rowH),
        accentShape(k, 'circle', listX + pad, y + (rowH - d) / 2, d, d, {
          label: 'ABC'[i]!,
          textBold: true,
          textSize: labelPx(k, 4.4),
        }),
        k.text(listX + pad * 2 + d, y, listW - pad * 3 - d, rowH, answer, {
          ...slideType(k, 4.4),
          textBold: true,
          textAlignY: 'middle',
        }),
      ];
    }),
  ];
}

const PARTS = ['Where we are', 'Win the first week', 'Grow with the team', 'What we need'] as const;
// The part this sample section opens (its index in PARTS).
const CURRENT_PART = 1;

/** Section Opener: the deck and where it is over a hairline, the part's number set huge, its title and a line, and
 *  every part along the foot with this one marked in the accent. */
export function sectionOpenerSlide(k: Kit): Element[] {
  const { width: W, height: H } = k.box;
  const { u } = k;
  const footY = H - u * 8;
  return [
    ...headerLine(k, 'ONBOARDING THAT SELLS ITSELF', 'PART 2 OF 4'),
    k.text(0, u * 13, W * 0.5, u * 27, '02', {
      ...display(k, 24, 21),
      textAlignY: 'top',
    }),
    displayTitle(k, 0, u * 41, W * 0.82, u * 21, 'Win the first week', 8.5, 7.5),
    lead(
      k,
      0,
      u * 63,
      W * 0.64,
      u * 12,
      'Why customers who finish setup in a day stay three times as long.',
    ),
    ...columns(W, PARTS.length, u * 4).flatMap(({ at, size }, i) => {
      const here = i === CURRENT_PART;
      const label = k.text(at, footY, size, u * 8, `0${i + 1}  ${PARTS[i]}`, {
        ...slideType(k, 2.9),
        textBold: here,
        textAlignY: 'bottom',
      });
      return [
        here
          ? accentShape(k, 'square', at, footY - u * 3, size, u * 1, {
              borderRadius: 'full',
              // A filled bar, no border: a border's width is drawn inside so thin a box, leaving no fill.
              strokeWidth: 'none',
            })
          : hairline(k, at, footY - u * 2.5, size),
        here ? label : muted(label),
      ];
    }),
  ];
}

const TERMS = [
  ['Decision', 'Fund one of three bets'],
  ['Who decides', 'Product leadership'],
  ['Time', '45 minutes'],
] as const;

/** Why We're Here: the meeting's goal as one large sentence, a line of context, and its terms on three cards. */
export function meetingPurposeSlide(k: Kit): Element[] {
  const { width: W, height: H } = k.box;
  const { u } = k;
  const cardH = u * 30;
  const cardY = H - cardH;
  const pad = u * 5;
  return [
    muted(eyebrow(k, 0, 0, W * 0.6, "WHY WE'RE HERE")),
    displayTitle(
      k,
      0,
      u * 9,
      W * 0.9,
      cardY - u * 26,
      'Agree which onboarding bet we fund first, so the team can start in February.',
      9.6,
      7.6,
    ),
    lead(
      k,
      0,
      cardY - u * 15,
      W * 0.8,
      u * 11,
      'We have all read the three proposals. Today we choose.',
    ),
    ...columns(W, TERMS.length, u * 4).flatMap(({ at, size }, i) => {
      const [label, value] = TERMS[i]!;
      return [
        card(k, at, cardY, size, cardH),
        muted(k.text(at + pad, cardY + pad, size - 2 * pad, u * 6, label, slideType(k, 3))),
        k.text(at + pad, cardY + pad + u * 8, size - 2 * pad, cardH - 2 * pad - u * 8, value, {
          ...slideType(k, 5.2),
          textBold: true,
        }),
      ];
    }),
  ];
}

type IntroLayout = {
  id: IntroSlideLayoutId;
  category: LayoutCategoryId;
  label: string;
  description: string;
  whenToUse: string;
  build: (box: LayoutBox) => Element[];
};

const intro = (
  id: IntroSlideLayoutId,
  label: string,
  description: string,
  whenToUse: string,
  build: (k: Kit) => Element[],
): IntroLayout => ({
  id,
  category: 'intro',
  label,
  description,
  whenToUse,
  build: (b) => build(kit(b)),
});

// Each description says what the layout is, its whenToUse when to reach for it, when not to, and what to fill in.
export const INTRO_SLIDE_LAYOUTS: readonly IntroLayout[] = [
  intro(
    'slide-cover',
    'Cover',
    'The title set huge under a header line, a lead, and who is presenting, their role and how long',
    'The first slide of a talk or report deck when there is no picture to lead with. Not for a section inside the deck (Section Opener). Fill the title (under 8 words), subtitle (one sentence on what the deck answers), the header line (organisation and event, then the date) and the three facts (presenter, role, length).',
    coverSlide,
  ),
  intro(
    'slide-cover-photo',
    'Photo Cover',
    'The title and lead beside a tall picture with a caption naming it, and who presents and when',
    'The first slide when a photo of the place, product or people sets the scene. Not without a picture to add (use Cover). Fill the title (under 8 words), subtitle (one sentence), the eyebrow (organisation and event), presenter and date, and the caption naming the photo; the picture starts empty.',
    coverPhotoSlide,
  ),
  intro(
    'slide-keynote-opener',
    'Keynote Opener',
    'The event in an accent pill, a very large title, and the speaker with their photo, venue and date',
    'The opening slide of a talk on a stage or at a conference, read from the back of the room. Not for an internal meeting (Why We Are Here or Cover). Fill the title (under 7 words), the event name, the speaker name and role, and the venue and date.',
    keynoteOpenerSlide,
  ),
  intro(
    'slide-speaker-intro',
    'Speaker Intro',
    'A tall portrait, the name set large, the role, a short bio and three credentials as figures',
    'Introduces the person speaking, or a guest, early in a talk: why the room should listen. Not for a team of several people (Closing has team layouts). Fill the name, role, a bio of one or two sentences, and three credentials as a figure and a short caption each (12 yrs, 40+).',
    speakerIntroSlide,
  ),
  intro(
    'slide-opening-question',
    'Opening Question',
    'One question set very large, and three answers to vote on, each led by its letter',
    'Opens a talk or workshop by asking the room something with three possible answers, to get hands up. Not for a question with no answers to choose from (use Statement in Highlights). Fill the question (under 12 words), three short answers, and how to answer.',
    openingQuestionSlide,
  ),
  intro(
    'slide-section-opener',
    'Section Opener',
    "The part's number set huge, its title and a line, and every part along the foot with this one marked",
    'Opens each part of a longer deck so the audience sees where they are. Not for the first slide (Cover). Fill the number (02), the part title, one line on what it covers, the deck name and "Part 2 of 4", and the four part names; repeat it with the next part marked.',
    sectionOpenerSlide,
  ),
  intro(
    'slide-meeting-purpose',
    "Why We're Here",
    'The goal of the meeting as one large sentence, a line of context, and the decision, who decides and the time on cards',
    'Opens a working meeting by saying what it must achieve. Not for a talk to an audience (Cover or Keynote Opener). Fill the goal as one sentence (under 20 words), a line of context, then the decision needed, who decides and how long the meeting has.',
    meetingPurposeSlide,
  ),
];
