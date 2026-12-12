// The Content slide layouts (docs/specs/007-editor/pages-mode.md "Slide layouts", Content; Work Tracker 1730): the
// everyday explaining slides, each built for one explaining job and led by one thing (the claim, the statement, the
// term, the picture's markers). Pure builders on the slide kit, in units of the slide's height, so a 16:9 slide (178
// units wide) and a 4:3 one (133) both fit; display type steps down on the narrower slide. Colours are the theme's:
// the quieter ink is the theme's own at MUTED_INK, the accent a shape bound to the Bold preset (a dot, a numbered
// disc, a marker), so a theme change or a dark page re-inks every part. Sample words tell one story: Fieldwork's new
// first week for customers, the talk the Intro slides open.
import type { Element } from '@livedocuments/document';
import { kit, type Kit, type LayoutBox } from './page-layout-kit';
import {
  accentDot,
  accentNumber,
  bleedPanel,
  card,
  columns,
  display,
  displayTitle,
  eyebrow,
  faceClear,
  hairline,
  muted,
  slideType,
  smallLabel,
} from './slide-layout-kit';
import type { LayoutCategoryId } from './layout-categories';

export type ContentSlideLayoutId =
  | 'slide-key-points'
  | 'slide-three-ideas'
  | 'slide-statement-support'
  | 'slide-questions-answers'
  | 'slide-key-idea'
  | 'slide-tips'
  | 'slide-walkthrough';

// A slide narrower than this many units (a 4:3 one) sets its type a step smaller, as display() does.
const NARROW_UNITS = 150;

/** Type `wide` units tall on a 16:9 slide, `narrow` on a 4:3 one. */
function sized(k: Kit, wide: number, narrow: number) {
  return slideType(k, k.box.width / k.u < NARROW_UNITS ? narrow : wide);
}

/** A point's own line in bold, and the quieter line of why under it: the type the rows of points, tips and notes
 *  share. */
const pointType = (k: Kit) => ({ ...sized(k, 5.4, 4.6), textBold: true });
const whyType = (k: Kit) => sized(k, 4.2, 3.6);

const POINTS = [
  ['Set up in a day, not a week', "Guided import moves a team's files in one sitting."],
  ['One person invites the rest', 'Invites go out from the first project, not a settings page.'],
  ['A first win before lunch', 'The sample project shows a finished report in ten minutes.'],
  ['Help where people get stuck', 'Tips appear at the three steps where most people stop.'],
] as const;

/** Key Points: the claim set large in a left column, and four points down the right, each an accent dot, the point
 *  in bold and a quiet line of why, hairlines between. The title-and-content layout. */
export function keyPointsSlide(k: Kit): Element[] {
  const { width: W, height: H } = k.box;
  const { u } = k;
  const colW = W * 0.37;
  const x = colW + u * 9;
  const w = W - x;
  const rowH = H / POINTS.length;
  const textX = x + u * 5;
  const textW = w - u * 5;
  const lineH = u * 7.5;
  return [
    muted(eyebrow(k, 0, 0, colW, 'ONBOARDING · WHAT CHANGES')),
    displayTitle(k, 0, u * 9, colW, u * 50, 'New teams get value on day one', 10, 7.6),
    // The lead sits at the foot of the column, level with the last point, so it reads as placed however many lines
    // the claim runs to (top-aligned at a fixed height it floated in the middle of the column).
    muted(
      k.text(
        0,
        H - u * 24,
        colW,
        u * 24,
        'Four changes to the first week, each where teams stall today.',
        {
          ...slideType(k, 4.2),
          textAlignY: 'bottom',
        },
      ),
    ),
    ...POINTS.flatMap(([words, reason], i) => {
      const top = i * rowH;
      const lineY = top + u * 3;
      return [
        ...(i > 0 ? [hairline(k, x, top, w)] : []),
        accentDot(k, x, lineY, lineH),
        k.text(textX, lineY, textW, lineH, words, { ...pointType(k), textAlignY: 'middle' }),
        muted(k.text(textX, lineY + lineH, textW, rowH - lineH - u * 4, reason, whyType(k))),
      ];
    }),
  ];
}

const IDEAS = [
  [
    '01',
    'Start from their work',
    'Import the files a team already has, so the first screen is theirs.',
  ],
  [
    '02',
    'Teach at the moment',
    'Explain a feature the first time someone reaches for it, in one line.',
  ],
  ['03', 'Make sharing the goal', 'A project counts as set up once a second person has opened it.'],
] as const;

/** Three Ideas: a title across the top, three columns along the foot, each a large quiet number over a hairline, the
 *  idea in bold and a paragraph. */
export function threeIdeasSlide(k: Kit): Element[] {
  const { width: W, height: H } = k.box;
  const { u } = k;
  const top = u * 38;
  return [
    muted(eyebrow(k, 0, 0, W * 0.7, 'HOW WE WILL GET THERE')),
    displayTitle(k, 0, u * 9, W * 0.84, u * 27, 'Three ideas behind the new first week', 10, 7.6),
    ...columns(W, IDEAS.length, u * 7).flatMap(({ at, size }, i) => {
      const [n, idea, line] = IDEAS[i]!;
      return [
        muted(k.text(at, top, size, u * 15, n, { ...display(k, 12, 10), textAlignY: 'bottom' })),
        hairline(k, at, top + u * 17, size),
        k.text(at, top + u * 20, size, u * 13, idea, pointType(k)),
        muted(k.text(at, top + u * 34, size, H - top - u * 34, line, whyType(k))),
      ];
    }),
  ];
}

const SUPPORT = [
  ['THE EVIDENCE', 'Teams that share in week one are three times as likely to stay a year.'],
  ['THE CAUSE', 'Most stop at importing files, before anyone else is invited.'],
  ['THE CHANGE', 'Invites move into the first project; the import runs behind it.'],
] as const;

/** Rows down a soft card: each a small label over a sentence, hairlines between, sharing the card's height. */
function labelledRows(
  k: Kit,
  x: number,
  w: number,
  h: number,
  rows: readonly (readonly [string, string])[],
  type: ReturnType<typeof sized>,
): Element[] {
  const { u } = k;
  const pad = u * 6;
  const rowH = (h - 2 * pad) / rows.length;
  return [
    card(k, x, 0, w, h),
    ...rows.flatMap(([label, text], i) => {
      const top = pad + i * rowH;
      return [
        ...(i > 0 ? [hairline(k, x + pad, top, w - 2 * pad)] : []),
        smallLabel(k, x + pad, top + u * 3, w - 2 * pad, label),
        k.text(x + pad, top + u * 9, w - 2 * pad, rowH - u * 10, text, type),
      ];
    }),
  ];
}

/** Statement and Support: the statement set very large on the left with its source at the foot, and three supports on
 *  a soft card at the right. */
export function statementSupportSlide(k: Kit): Element[] {
  const { width: W, height: H } = k.box;
  const { u } = k;
  const colW = W * 0.52;
  const x = colW + u * 8;
  return [
    muted(eyebrow(k, 0, 0, colW, 'THE ONE THING TO KNOW')),
    displayTitle(k, 0, u * 9, colW, u * 74, 'A team that shares in its first week stays.', 12.5, 9),
    muted(
      k.text(0, H - u * 7, colW, u * 7, 'Fieldwork customer data, 2,400 teams, 2025 to 2026', {
        ...slideType(k, 3),
        textAlignY: 'bottom',
      }),
    ),
    ...labelledRows(k, x, W - x, H, SUPPORT, sized(k, 4.4, 3.6)),
  ];
}

const QUESTIONS = [
  [
    'Do we have to move everything at once?',
    'No. Import one project first; the rest can follow at your own pace.',
  ],
  [
    'Who can see what we bring in?',
    'Only your team, until you share a project with someone outside it.',
  ],
  ['What happens to our old links?', 'They keep working for a year, and open the new copy.'],
] as const;

/** Questions and Answers: a title, then three rows under hairlines, each an accent dot and the question in bold on the
 *  left and its answer in the quieter ink on the right. */
export function questionsAnswersSlide(k: Kit): Element[] {
  const { width: W, height: H } = k.box;
  const { u } = k;
  const top = u * 30;
  const rowH = (H - top) / QUESTIONS.length;
  const qX = u * 5;
  const aX = W * 0.5;
  const type = { ...sized(k, 6, 4.8), textBold: true };
  // A question's first line, for its dot to sit level with.
  const lineH = u * 7.5;
  return [
    muted(eyebrow(k, 0, 0, W * 0.7, 'MOVING TO FIELDWORK')),
    displayTitle(k, 0, u * 9, W * 0.94, u * 18, 'What teams ask before they switch', 8, 6.6),
    ...QUESTIONS.flatMap(([q, a], i) => {
      const y = top + i * rowH;
      const textY = y + u * 4;
      return [
        hairline(k, 0, y, W),
        accentDot(k, 0, textY, lineH),
        k.text(qX, textY, aX - qX - u * 6, rowH - u * 6, q, type),
        muted(k.text(aX, textY + u * 0.6, W - aX, rowH - u * 6.6, a, sized(k, 4.8, 3.8))),
      ];
    }),
  ];
}

const IDEA_NOTES = [
  ['FOR EXAMPLE', 'A team sends its first client report from Fieldwork on day two.'],
  ['WHY IT MATTERS', 'Under a day, and nine teams in ten are still with us a year on.'],
] as const;

/** Key Idea: the term set huge and its definition as one large sentence, an example and why it matters on a card. */
export function keyIdeaSlide(k: Kit): Element[] {
  const { width: W, height: H } = k.box;
  const { u } = k;
  const colW = W * 0.56;
  const x = colW + u * 8;
  return [
    muted(eyebrow(k, 0, 0, colW, 'A WORD WE WILL USE TODAY')),
    displayTitle(k, 0, u * 9, colW, u * 44, 'Time to value', 18, 13),
    k.text(
      0,
      u * 54,
      colW,
      u * 46,
      'How long a new team takes, from signing up, to finish something it could not do before.',
      { ...sized(k, 6.4, 5), textAlignY: 'bottom' },
    ),
    ...labelledRows(k, x, W - x, H, IDEA_NOTES, sized(k, 4.6, 3.8)),
  ];
}

const TIPS = [
  ['Invite one person first', 'Pick the colleague who will open it today.'],
  ['Start from a real project', 'Not a sample: the work you are doing this week.'],
  ['Turn on the weekly digest', 'It shows what moved while you were away.'],
  ['Pin your three key files', 'They stay at the top of every project.'],
] as const;

/** Tips: a panel in the theme's fill to the left edge holding the title and where the tips come from, and four tips
 *  down the right, each a numbered accent disc, the tip in bold and a quiet line of why. */
export function tipsSlide(k: Kit): Element[] {
  const { width: W, height: H } = k.box;
  const { u, bleed: b } = k;
  const panelW = W * 0.37;
  const textW = panelW - u * 8;
  const x = panelW + u * 9;
  const rowH = H / TIPS.length;
  const d = u * 9;
  const textX = x + d + u * 4.5;
  const tipW = W - textX;
  // A tip's own box: room for it to take a second line on a 4:3 slide.
  const tipH = u * 12;
  return [
    bleedPanel(k, -b, -b, panelW + b, H + 2 * b),
    muted(eyebrow(k, 0, 0, textW, 'QUICK TIPS')),
    displayTitle(k, 0, u * 9, textW, u * 54, 'Get more from your first week', 10, 7.6),
    muted(
      k.text(0, H - u * 14, textW, u * 14, 'From the teams who set up fastest in 2026.', {
        ...sized(k, 3.6, 3.2),
        textAlignY: 'bottom',
      }),
    ),
    ...TIPS.flatMap(([tip, reason], i) => {
      const top = i * rowH + (rowH - tipH - u * 10) / 2;
      return [
        accentNumber(k, x, top + (tipH - d) / 2, d, String(i + 1)),
        k.text(textX, top, tipW, tipH, tip, { ...pointType(k), textAlignY: 'middle' }),
        muted(k.text(textX, top + tipH, tipW, u * 10, reason, whyType(k))),
      ];
    }),
  ];
}

const PARTS = [
  ['Projects', 'Every project your team can open, newest first.'],
  ['Share', 'Invites go out from here, with one click.'],
  ['Activity', 'What changed since you last looked.'],
] as const;
// Where each marker starts on the picture, as a share of its width and height: clear spots on the sample picture,
// moved onto the real picture's parts.
const MARKERS = [
  [0.12, 0.28],
  [0.58, 0.14],
  [0.8, 0.62],
] as const;

/** Walkthrough: a title over a picture with three numbered accent markers on it, and the three notes down the right,
 *  each the same number, the part's name in bold and a line on what it does. */
export function walkthroughSlide(k: Kit): Element[] {
  const { width: W, height: H } = k.box;
  const { u } = k;
  const picW = W * 0.58;
  const picY = u * 30;
  const picH = H - picY;
  const x = picW + u * 8;
  const rowH = picH / PARTS.length;
  const m = u * 8;
  const d = u * 7;
  const textX = x + d + u * 4;
  const textW = W - textX;
  return [
    muted(eyebrow(k, 0, 0, picW, 'YOUR FIRST SCREEN')),
    displayTitle(k, 0, u * 8, W * 0.9, u * 19, 'Find your way around the home screen', 8.5, 6.6),
    // The face sits below the top markers and left of the lower one.
    faceClear(
      k,
      k.image(0, picY, picW, picH),
      0,
      picY + MARKERS[0][1] * (picH - m) + m + u,
      MARKERS[2][0] * (picW - m) - u,
      picH - (MARKERS[0][1] * (picH - m) + m + u),
    ),
    ...MARKERS.map(([fx, fy], i) =>
      accentNumber(k, fx * (picW - m), picY + fy * (picH - m), m, String(i + 1)),
    ),
    ...PARTS.flatMap(([name, line], i) => {
      const top = picY + i * rowH;
      return [
        accentNumber(k, x, top, d, String(i + 1)),
        k.text(textX, top, textW, d, name, { ...pointType(k), textAlignY: 'middle' }),
        muted(k.text(textX, top + d, textW, rowH - d - u * 2, line, whyType(k))),
      ];
    }),
  ];
}

type ContentLayout = {
  id: ContentSlideLayoutId;
  category: LayoutCategoryId;
  label: string;
  description: string;
  whenToUse: string;
  build: (box: LayoutBox) => Element[];
};

const content = (
  id: ContentSlideLayoutId,
  label: string,
  description: string,
  whenToUse: string,
  build: (k: Kit) => Element[],
): ContentLayout => ({
  id,
  category: 'content',
  label,
  description,
  whenToUse,
  build: (b) => build(kit(b)),
});

// Each description says what the layout is, its whenToUse when to reach for it, when not to, and what to fill in.
export const CONTENT_SLIDE_LAYOUTS: readonly ContentLayout[] = [
  content(
    'slide-key-points',
    'Key Points',
    'A claim set large in a left column, and four points down the right, each a bold line and a line of why',
    'One claim and the two to four points behind it. Not steps (Steps), figures (Data) or two sides (Detail). Fill title (the claim, under 10 words), subtitle, four bullets (under 6 words) and body: the eyebrow, then a line of why per point.',
    keyPointsSlide,
  ),
  content(
    'slide-three-ideas',
    'Three Ideas',
    'A title over three columns, each a large number, an idea in bold and a paragraph',
    'Three parallel ideas or reasons, each explained in a sentence. Not a sequence (Steps). Fill title (under 10 words), body (the eyebrow, then each idea and its sentence) and figures (01 to 03).',
    threeIdeasSlide,
  ),
  content(
    'slide-statement-support',
    'Statement and Support',
    'One sentence set very large with its source, and three supports on a card: evidence, cause, change',
    'A claim to believe, held up by three reasons. Not a sentence alone (Statement). Fill title (the statement, under 12 words), subtitle (its source) and body: the eyebrow, then three labels, each with a sentence.',
    statementSupportSlide,
  ),
  content(
    'slide-questions-answers',
    'Questions and Answers',
    'Three questions in bold, each beside its answer, in rows under hairlines',
    'Answers to two or three questions an audience has. Not a vote (Opening Question) or open questions (Questions). Fill title, three bullets (the questions, under 10 words) and body: the eyebrow, then each answer (under 25 words).',
    questionsAnswersSlide,
  ),
  content(
    'slide-key-idea',
    'Key Idea',
    'One term set huge, its definition as a large sentence, and an example and why it matters on a card',
    'Defines one term the talk relies on. Not a list of terms. Fill title (the term, 1 to 4 words), subtitle (its definition, under 20 words) and body: the eyebrow, then two labels (an example, why it matters), each with a sentence.',
    keyIdeaSlide,
  ),
  content(
    'slide-tips',
    'Tips',
    'A panel holding the title, and four numbered tips down the right, each a bold line and a line of why',
    'Four tips, habits or dos in no fixed order. Not steps in order (Steps). Fill title (under 8 words), subtitle (where the tips come from) and body: the eyebrow, then each tip (under 6 words) and its line of why.',
    tipsSlide,
  ),
  content(
    'slide-walkthrough',
    'Walkthrough',
    'A picture with three numbered markers on it, and a note for each part down the right',
    "Explains a screenshot, map or diagram part by part. Not a picture needing no pointing (Media). Fill title and body: the eyebrow, then each part's name (1 to 3 words) and what it does; add the picture, move the markers onto it.",
    walkthroughSlide,
  ),
];
