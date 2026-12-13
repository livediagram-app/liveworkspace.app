// Slide deck templates built from the slide layouts (docs/specs/008-canvas/canvas-and-palette.md
// "Templates on pages"): each a handful of slide pages, each page one slide layout
// (slide-layouts-*.ts) with its sample text replaced by the deck's own, in the order the layout
// writes it. Each opens and closes on an animated background of its own colours
// (docs/specs/007-editor/pages-mode.md "Animated backgrounds"); the slides between sit on a soft
// still gradient, so they read and print plainly.
// Pure: the pages are declared once and the elements built on them.
import {
  isBoxed,
  layOutPages,
  pageInkFor,
  type Element,
  type LaidOutPage,
  type Page,
  type PageBackground,
  type PageMotion,
  type PageMotionColouringId,
  type ShapeElement,
  type ThemeGradientName,
} from '@livedocuments/document';
import { buildPageLayout } from './page-layout-build';
import { kit } from './page-layout-kit';
import type { PageLayoutId } from './page-layouts';
import { themeGradientBackground, themeMotionBackground } from './template-backgrounds';
import { templateSlidePage } from './template-page-kit';
import { BOARD_UPDATE } from './template-board-update';
import { chartHighlight } from './slide-layouts-data';

export type LayoutDeckKind =
  | 'launch-keynote'
  | 'quarterly-review'
  | 'team-welcome'
  | 'workshop-kickoff'
  | 'class-lesson'
  | 'board-update';

// A slide chart's own figures (docs/specs/008-canvas/blueprints/template-content.md "Deck chart data"), merged over
// the first chart its layout makes so the bars say what the words say.
type DeckChart = Partial<
  Pick<
    ShapeElement,
    'pieSlices' | 'lineCategories' | 'lineSeries' | 'chartLegend' | 'chartLegendPosition'
  >
>;

export type DeckSlide = {
  name: string;
  layout: PageLayoutId;
  // The layout's text, in the order it writes it (the same count: layout-decks.test.ts pins it).
  labels: readonly string[];
  // Its points come in one column at a time while presenting (template-content.md "Builds"): this many equal columns
  // across the slide, below its heading and above its source line.
  build?: number;
  chart?: DeckChart;
  // Each progress ring's or bar's fill, in the order the layout draws them, so it shows the figure written beside it.
  progress?: readonly number[];
  // Its picture frame drawn as a sample portrait (samplePortrait), so a slide about a person ships with one: a
  // template carries no picture bytes of its own.
  portrait?: true;
};

export type LayoutDeck = {
  // The opening and closing slides' animated background, in one of the theme's colourings (a
  // template's backgrounds are the theme's own: template-backgrounds).
  motion: PageMotion;
  dark: PageMotionColouringId;
  // The slides between: one of the theme's soft gradients.
  light: ThemeGradientName;
  slides: readonly DeckSlide[];
};

const animated = (d: LayoutDeck): PageBackground => themeMotionBackground(d.motion, d.dark);
const still = (d: LayoutDeck): PageBackground => themeGradientBackground(d.light);

// The band of a slide whose columns build (template-content.md "Constants"): below its heading, above its source line.
export const BUILD_TOP = 0.28;
export const BUILD_FOOT = 0.9;

export const LAYOUT_DECKS: Record<LayoutDeckKind, LayoutDeck> = {
  // A product launch keynote for a made-up note-taking app, Lumen: the hook, why it matters, what
  // it does, the numbers from the beta, the plan to launch, and the ask.
  'launch-keynote': {
    motion: 'aurora',
    dark: 'night',
    light: 'dawn',
    slides: [
      {
        name: 'Launch',
        layout: 'slide-cover',
        labels: [
          'LUMEN · LAUNCH EVENT',
          'MARCH 2027',
          'Lumen 2.0',
          'Notes that find you, before you go looking',
          'Presented by',
          'Priya Shah',
          'Role',
          'CEO, Lumen',
          'Length',
          '20 minutes',
        ],
      },
      {
        name: 'The Hook',
        layout: 'slide-opening-question',
        labels: [
          'A QUICK QUESTION',
          'How much of what you wrote down last month could you find right now?',
          'Most people say less than a third.',
          'A',
          'Almost all of it',
          'B',
          'About half',
          'C',
          'Less than a third',
        ],
      },
      {
        name: 'What It Does',
        layout: 'slide-three-ideas',
        build: 3,
        labels: [
          'WHAT IS NEW IN 2.0',
          'Three things 2.0 does for your notes',
          '01',
          'Recall',
          'Surfaces the note you need when the meeting it is about starts.',
          '02',
          'Private',
          'Runs on your device; your notes never train anything.',
          '03',
          'Together',
          'Share a notebook and see edits land live.',
        ],
      },
      {
        name: 'The Beta',
        layout: 'slide-three-numbers',
        labels: [
          'LUMEN 2.0 BETA · SIX MONTHS',
          'Testers kept coming back to their notes',
          '41k',
          'beta testers',
          '62 COUNTRIES',
          'twice the Lumen 1 beta',
          '3.1×',
          'more notes reopened',
          '▲ ON LUMEN 1',
          'a week after they were written',
          '92%',
          'would miss it',
          'IF IT WENT AWAY',
          'asked at the end of the beta',
          'Source: Lumen beta analytics, September 2026 to February 2027.',
        ],
      },
      {
        name: 'Launch Plan',
        layout: 'slide-four-steps',
        build: 4,
        labels: [
          'LUMEN 2.0 · LAUNCH PLAN',
          'From beta to every app store',
          'START TO FINISH',
          '8 weeks',
          '01',
          'Beta',
          'Testers move to 2.0 tonight.',
          'TONIGHT',
          '02',
          'Waitlist',
          'Open to everyone on the waitlist.',
          'WEEK 2',
          '03',
          'Teams',
          'Teams and shared notebooks arrive.',
          'WEEK 4',
          '04',
          'Everyone',
          'Lumen 2.0 in every app store.',
          'WEEK 8',
        ],
      },
      {
        name: 'The Ask',
        layout: 'slide-the-ask',
        labels: [
          'TONIGHT · ON EVERY DEVICE',
          'Open Lumen, write one note, and let it find you tomorrow',
          'Lumen 2.0 is free for everyone, on every phone and laptop, from today.',
          'GET IT AT',
          'lumen.example.com',
          'PRICE',
          'Free',
          'WORKS ON',
          'Every device',
          'ONE THING TO DO',
        ],
      },
    ],
  },
  // A quarterly business review for a support team: the agenda, the headline result, the goals,
  // what is next, who does what, and questions.
  'quarterly-review': {
    motion: 'mesh',
    dark: 'deep',
    light: 'dawn',
    slides: [
      {
        name: 'Q3 Review',
        layout: 'slide-cover',
        labels: [
          'QUARTERLY BUSINESS REVIEW',
          'OCTOBER 2026',
          'Customer Support, Q3',
          'Faster answers, happier customers, a smaller backlog',
          'Presented by',
          'Support Leadership',
          'Meeting',
          'Monthly All-Hands',
          'Length',
          '30 minutes',
        ],
      },
      {
        name: 'Agenda',
        layout: 'slide-agenda',
        labels: [
          'AGENDA',
          'In the next 45 minutes',
          'Bring your questions for the end.',
          '01',
          'The quarter',
          'Tickets, response times and the backlog',
          '10 min',
          '02',
          'Against our goals',
          'Two met, one missed, and why',
          '10 min',
          '03',
          'Next quarter',
          'Chat support and a self-serve help centre',
          '15 min',
          '04',
          'Your questions',
          'Anything about the numbers or the plan',
          '10 min',
        ],
      },
      {
        name: 'The Quarter',
        layout: 'slide-chart-headline',
        chart: {
          pieSlices: chartHighlight(
            [
              ['Apr', 1840],
              ['May', 2010],
              ['Jun', 2260],
              ['Jul', 2390],
              ['Aug', 2650],
              ['Sep', 2980],
            ],
            5,
          ),
        },
        labels: [
          'TICKETS SOLVED · 2026',
          'One queue means more solved every month',
          '+62%',
          'tickets solved in September than in April',
          'Source: help desk reports, April to September 2026.',
        ],
      },
      {
        name: 'Goals',
        layout: 'slide-goal-scorecard',
        // The goal behind goes last: its row holds the solid pill (Work Tracker 1733).
        progress: [72, 90, 88, 45],
        labels: [
          'SUPPORT GOALS · TO 30 SEPTEMBER',
          'Three of four goals on track; self-serve is behind',
          'Goal',
          'So far',
          'Against the year’s target',
          'Status',
          'Reply in an hour',
          '7,200',
          'out of 10,000',
          'On track',
          'Satisfaction',
          '4.5',
          'out of 5.0',
          'On track',
          'Agents trained',
          '14',
          'out of 16',
          'On track',
          'Self-serve answers',
          '450',
          'out of 1,000',
          'Behind',
        ],
      },
      {
        name: 'Next Quarter',
        layout: 'slide-horizons',
        labels: [
          'NEXT QUARTER · SUPPORT',
          'Self-serve first, then smarter routing, then phone',
          'NOW',
          'This quarter',
          'Article sprint',
          'Chat on the website',
          'Weekend cover',
          'NEXT',
          'Next quarter',
          'Smart routing',
          'Health scores',
          'Quality reviews',
          'LATER',
          'Next year',
          'Phone support',
          'A community forum',
          'A status page',
        ],
      },
      {
        name: 'Questions',
        layout: 'slide-open-questions',
        labels: [
          'Questions?',
          'Ask now, or later in #support-leads',
          'Q&A · 10 minutes',
          'YOU MIGHT BE WONDERING',
          'Why is self-serve behind?',
          'When does phone support start?',
          'Will weekend cover need more people?',
          '?',
        ],
      },
    ],
  },
  // A welcome deck for a new joiner's first morning: hello, who is their manager, the first week,
  // how the team works, the company's story, and who to ask.
  'team-welcome': {
    motion: 'bokeh',
    dark: 'night',
    light: 'glow',
    slides: [
      {
        name: 'Welcome',
        layout: 'slide-cover',
        labels: [
          'YOUR FIRST DAY',
          'WEEK ONE',
          'Welcome to the team',
          'Everything you need for a great first week, in six slides',
          'From',
          'People Team',
          'For',
          'New joiners',
          'Length',
          '15 minutes',
        ],
      },
      {
        name: 'Your Manager',
        layout: 'slide-speaker-intro',
        portrait: true,
        labels: [
          'MEET YOUR MANAGER',
          'Sam Okafor',
          'Engineering Lead, Payments',
          'Here six years, two of them leading your team. Ask about the time the coffee machine flooded.',
          '6 yrs',
          'at the company',
          '2 yrs',
          'leading your team',
          'Tue',
          'your weekly 1:1',
        ],
      },
      {
        name: 'Your First Week',
        layout: 'slide-objectives',
        labels: [
          'YOUR FIRST WEEK',
          'By Friday you will have',
          'Shipped a change',
          'A small one, reviewed and live, with your buddy.',
          'Met your team',
          'Coffee with each of them; the list is in your inbox.',
          'Found your way round',
          'The codebase, the tools, and where the good lunch is.',
        ],
      },
      {
        name: 'How We Work',
        layout: 'slide-tips',
        labels: [
          'HOW WE WORK',
          'Four habits of this team',
          'Learned the hard way, kept on purpose.',
          '1',
          'Write it down',
          'Decisions live in docs, not in hallways.',
          '2',
          'Ask early',
          'A question today saves a day of rework.',
          '3',
          'Small changes',
          'Ship little and often; review the same day.',
          '4',
          'Celebrate',
          'Wins go in #shout-outs, every Friday.',
        ],
      },
      {
        name: 'Our Story',
        layout: 'slide-milestone-story',
        labels: [
          'OUR STORY',
          'From a bedroom to a million payments a day',
          '300',
          'of us now, from two founders',
          '2018',
          'Founded at home',
          'Two founders, one laptop.',
          '2020',
          'First paying customer',
          'A bakery in Bristol, still with us.',
          '2022',
          'Fifty of us',
          'Offices in London and Lisbon.',
          '2024',
          'A million a day',
          'Payments, and no outage all year.',
          '2026',
          'You joined',
          'Welcome to the next chapter.',
        ],
      },
      {
        name: 'Who To Ask',
        layout: 'slide-the-team',
        portrait: true,
        labels: [
          'WHO TO ASK',
          'Four people who will get you through your first week',
          'Message any of us; no question is too small.',
          'Jo Lindqvist',
          'Your onboarding buddy',
          'ASK ABOUT',
          'Anything at all',
          'Sam Okafor',
          'Your manager',
          'ASK ABOUT',
          'Goals and your 1:1',
          'Ana Ruiz',
          'People team',
          'ASK ABOUT',
          'Leave and payroll',
          'Kim Tran',
          'IT help desk',
          'ASK ABOUT',
          'Laptop and access',
        ],
      },
    ],
  },
  // A kick-off for a half-day design workshop: why we are here, the outcomes, the agenda, how the
  // session runs, the ground rules, and a close.
  'workshop-kickoff': {
    motion: 'waves',
    dark: 'deep',
    light: 'haze',
    slides: [
      {
        name: 'Welcome',
        layout: 'slide-cover',
        labels: [
          'DESIGN WORKSHOP',
          'STUDIO B',
          'Rethinking checkout',
          'Twelve complaints, three ideas to test',
          'Facilitated by',
          'Lee Park',
          'When',
          '9:30 to 13:00',
          'Format',
          'Hands-on',
        ],
      },
      {
        name: 'Outcomes',
        layout: 'slide-objectives',
        labels: [
          'OUTCOMES',
          'By lunch we will have',
          'One shared problem',
          'Written in a sentence everyone agrees with.',
          'Three ideas to test',
          'Sketched, voted on and owned by a pair.',
          'A test plan',
          'Who we ask, what we show them, by when.',
        ],
      },
      {
        name: 'Agenda',
        layout: 'slide-agenda',
        labels: [
          'AGENDA',
          'This morning',
          'Coffee at 11:00, done by 13:00.',
          '01',
          'Listen to customers',
          'Twelve checkout complaints, read aloud',
          '45 min',
          '02',
          'Sketch alone',
          'Three ideas each, on paper',
          '40 min',
          '03',
          'Share and vote',
          'Two minutes a sketch, three dots each',
          '45 min',
          '04',
          'Plan the tests',
          'Who we ask, what we show, by when',
          '30 min',
        ],
      },
      {
        name: 'How It Runs',
        layout: 'slide-four-steps',
        build: 4,
        labels: [
          'HOW EACH ROUND RUNS',
          'The same rhythm every round, so you can focus on ideas',
          'EACH ROUND',
          '45 min',
          '01',
          'Diverge',
          'Everyone works alone, in silence.',
          '15 MIN',
          '02',
          'Share',
          'Two minutes each, no questions yet.',
          '15 MIN',
          '03',
          'Vote',
          'Three dots each, on the ideas, not the people.',
          '5 MIN',
          '04',
          'Decide',
          'The owner of the problem has the last word.',
          '10 MIN',
        ],
      },
      {
        name: 'Ground Rules',
        layout: 'slide-key-takeaway',
        labels: [
          'THE ONE RULE',
          'Quantity first, judging later: every idea counts until the last ten minutes.',
          'So today',
          'Every idea goes on a sticky, laptops stay closed, and we build with "yes, and".',
          'Workshop · Ground rules',
        ],
      },
      {
        name: 'Close',
        layout: 'slide-the-ask',
        labels: [
          'WORKSHOP · BEFORE YOU GO',
          'Pick the idea you would test first, and tell the person next to you why',
          'Then sign up to run its test in the next two weeks.',
          'SIGN UP AT',
          'example.com/tests',
          'TESTS RUN FOR',
          'Two weeks',
          'RESULTS AT',
          'Next workshop',
          'YOUR TURN',
        ],
      },
    ],
  },
  // A science lesson for a class (the Lesson Plan's water cycle, on slides): what we will learn, a question to
  // start them thinking, the four stages, a check, and the homework.
  'class-lesson': {
    motion: 'drift',
    dark: 'deep',
    light: 'mist',
    slides: [
      {
        name: 'Today',
        layout: 'slide-cover',
        labels: [
          'YEAR 7 SCIENCE',
          'LAB 2',
          'The Water Cycle',
          'Where every drop of rain has been, and where it goes next',
          'Teacher',
          'Ms Chen',
          'Lesson',
          'Tuesday, period 3',
          'Length',
          '50 minutes',
        ],
      },
      {
        name: 'We Will Learn',
        layout: 'slide-objectives',
        labels: [
          'WE WILL LEARN',
          'By the end of today you will be able to',
          'Name the four stages',
          'Evaporation, condensation, precipitation, collection.',
          'Explain each one',
          'What makes water rise as vapour and fall as rain.',
          'Draw the cycle',
          'From memory, with an arrow and a label for each stage.',
        ],
      },
      {
        name: 'Think',
        layout: 'slide-opening-question',
        labels: [
          'TALK TO YOUR PARTNER',
          'Where was the water in this glass a week ago?',
          'Agree one answer with your partner.',
          'A',
          'In a cloud',
          'B',
          'In the sea',
          'C',
          'Under the ground',
        ],
      },
      {
        name: 'The Cycle',
        layout: 'slide-cycle-ring',
        labels: [
          '1',
          '2',
          '3',
          '4',
          'Forever',
          'the same water, round and round',
          'THE WATER CYCLE',
          'Four stages, one circle, for millions of years',
          '01',
          'Evaporation',
          'The sun turns water into vapour.',
          '02',
          'Condensation',
          'Cold air turns vapour into clouds.',
          '03',
          'Precipitation',
          'Heavy drops fall as rain or snow.',
          '04',
          'Collection',
          'Rivers and seas gather it again.',
        ],
      },
      {
        name: 'Check',
        layout: 'slide-key-takeaway',
        labels: [
          'QUICK CHECK',
          'Show me the stage on your whiteboard.',
          'How',
          'I describe a moment, like a misted mirror, and you name its stage.',
          'Water cycle · Lesson 3',
        ],
      },
      {
        name: 'Homework',
        layout: 'slide-the-ask',
        labels: [
          'WATER CYCLE · LESSON 3',
          'Photograph one stage of the water cycle and write two sentences about it',
          'A puddle, a misted window or a cloud all count.',
          'DUE',
          'Friday',
          'HAND IN ON',
          'The class page',
          'LENGTH',
          'Two sentences',
          'HOMEWORK',
        ],
      },
    ],
  },
  // A quarterly update to a startup's board (template-board-update.ts).
  'board-update': BOARD_UPDATE,
};

/** A deck's pages: one 16:9 slide page per slide, the first and last on its animated background. */
export function layoutDeckPages(kind: LayoutDeckKind): Page[] {
  const deck = LAYOUT_DECKS[kind];
  const last = deck.slides.length - 1;
  return deck.slides.map((s, i) =>
    templateSlidePage(i + 1, s.name, i === 0 || i === last ? animated(deck) : still(deck)),
  );
}

const CHART_SHAPES: ReadonlySet<string> = new Set(['bar-chart', 'line-chart', 'pie-chart']);

// The sample portrait's own colours, as a picture's are (the layout gallery's sample sky): a sky-blue backdrop and
// the head and shoulders of a person in near white, the familiar avatar, the same on any theme and page.
const PORTRAIT_BACKDROP = '#7cb9f2';
const PORTRAIT_FIGURE = '#f1f7fe';
// In a round frame (Team) the figure sits inside the disc: this share of its width in from each side, and this share
// of its height up from its foot, where the disc narrows.
const ROUND_PORTRAIT_INSET = 0.16;
const ROUND_PORTRAIT_LIFT = 0.08;

/** A picture frame drawn as a portrait from shapes: its box as a rounded backdrop (a disc for a round frame), a head,
 *  and shoulders at its foot, the figure centred and kept inside the frame whatever its shape. */
export function samplePortrait(frame: {
  x: number;
  y: number;
  width: number;
  height: number;
  borderRadius?: string;
}): Element[] {
  const k = kit({ x: frame.x, y: frame.y, width: frame.width, height: frame.height });
  const round = frame.borderRadius === 'full';
  // A round frame keeps the figure inside the disc: inset from its sides and lifted off its foot.
  const inset = round ? frame.width * ROUND_PORTRAIT_INSET : 0;
  const w = frame.width - 2 * inset;
  const h = frame.height - (round ? frame.height * ROUND_PORTRAIT_LIFT : 0);
  const head = Math.min(w * 0.36, h * 0.24);
  const shouldersW = Math.min(w * 0.74, head * 2.2);
  const shouldersH = Math.min(h * 0.24, head * 0.95);
  const plain = { label: '', strokeColor: 'transparent', strokeWidth: 'none' as const };
  return [
    k.shape(round ? 'circle' : 'square', 0, 0, frame.width, frame.height, {
      ...plain,
      fillColor: PORTRAIT_BACKDROP,
      ...(round ? {} : { borderRadius: 'lg' as const }),
    }),
    k.shape('circle', inset + (w - head) / 2, h - shouldersH - head * 1.1, head, head, {
      ...plain,
      fillColor: PORTRAIT_FIGURE,
    }),
    k.shape('square', inset + (w - shouldersW) / 2, h - shouldersH, shouldersW, shouldersH, {
      ...plain,
      fillColor: PORTRAIT_FIGURE,
      borderRadius: 'full',
    }),
  ];
}

// An element in the slide's build band takes its column's step, left to right, rising in; an arrow follows its ends
// and anything above or below the band is there from the start (template-content.md "Builds"). So is anything wider
// than a column and a half, such as the rail the steps sit on: it would otherwise arrive with one middle step.
function withColumnBuild(el: Element, page: LaidOutPage, columns: number): Element {
  if (!isBoxed(el)) return el;
  const { x, y, width, height } = page.rect;
  if (el.width > (width / columns) * 1.5) return el;
  const cx = el.x + el.width / 2 - x;
  const cy = el.y + el.height / 2 - y;
  if (cy < height * BUILD_TOP || cy > height * BUILD_FOOT) return el;
  const column = Math.min(columns - 1, Math.max(0, Math.floor((cx / width) * columns)));
  return { ...el, build: { order: column + 1, effect: 'rise' } } as Element;
}

/** A deck's elements: each slide's layout on its page, its text the deck's own. */
export function buildLayoutDeck(kind: LayoutDeckKind): Element[] {
  const deck = LAYOUT_DECKS[kind];
  const declared = layoutDeckPages(kind);
  const pages = layOutPages(declared);
  // Picture frames drawn as sample portraits once the pages are inked: the portrait's own colours are a picture's,
  // never re-inked for the page.
  const portraits = new Set<string>();
  const built = pages.flatMap((page, i) => {
    const slide = deck.slides[i]!;
    let at = 0;
    let charted = false;
    let ring = 0;
    return buildPageLayout(slide.layout, page).flatMap((el): Element[] => {
      if (slide.portrait && el.type === 'image') portraits.add(el.id);
      const own = el;
      let out: Element = { ...el };
      if (typeof own.label === 'string' && own.label.length > 0) {
        if (at < slide.labels.length) out.label = slide.labels[at]!;
        at += 1;
      }
      if (slide.chart && !charted && out.type === 'shape' && CHART_SHAPES.has(out.shape)) {
        out = { ...out, ...slide.chart };
        charted = true;
      }
      if (
        slide.progress &&
        out.type === 'shape' &&
        (out.shape === 'progress-ring' || out.shape === 'progress-bar')
      ) {
        const progress = slide.progress[ring++];
        if (progress !== undefined) out = { ...out, progress };
      }
      return [slide.build ? withColumnBuild(out, page, slide.build) : out];
    });
  });
  // Each page's content inked for its background, as a fill picked in the editor is (re-inking):
  // icons and text with no colour of their own read on the deck's dark and pale colours alike.
  let tab = { elements: built, pages: declared };
  for (const page of declared) tab = pageInkFor(tab, page.id, page.background).tab;
  return tab.elements.flatMap((el) =>
    el.type === 'image' && portraits.has(el.id) ? samplePortrait(el) : [el],
  );
}
