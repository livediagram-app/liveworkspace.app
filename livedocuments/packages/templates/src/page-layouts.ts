// Page layouts (docs/specs/007-editor/pages-mode.md "Layouts"): ready-made arrangements put
// onto ONE Infographic page, to start from and then edit. Pure builders: the page's content box (the
// page less its margins) in, ordinary elements out, laid out in proportions of the box so a layout
// fits every size and orientation. Elements carry no colours of their own: the tab's theme paints
// them, and a dark page inks them light. A "wide" box (landscape, a slide) gets a side-by-side
// arrangement where a stack would be squashed.
import type { Element } from '@livedocuments/document';
import { heading, kit, verticalSteps, type Kit, type LayoutBox } from './page-layout-kit';
import { buildChecklist, buildEvent, buildTeam } from './page-layouts-extra';
import { buildPoster, buildProfile, buildRoadmap } from './page-layouts-more';

import { buildBeforeAfter, buildFeatureMatrix, buildProsCons } from './page-layouts-compare';
import { buildCycle, buildFunnel } from './page-layouts-figures';

import { COVERS_SET_LAYOUTS, type CoversSetLayoutId } from './page-layouts-set-covers';
import {
  buildSectionDivider,
  buildTitlePage,
  INTRO_SET_LAYOUTS,
  type IntroSetLayoutId,
} from './page-layouts-set-intro';
import { AGENDA_SET_LAYOUTS, type AgendaSetLayoutId } from './page-layouts-set-agenda-2';
import { CONTENT_SET_LAYOUTS, type ContentSetLayoutId } from './page-layouts-set-content-3';
import {
  HIGHLIGHTS_SET_LAYOUTS,
  type HighlightsSetLayoutId,
} from './page-layouts-set-highlights-3';
import { POSTERS_SET_LAYOUTS, type PostersSetLayoutId } from './page-layouts-set-posters';
import { DATA_SET_LAYOUTS, type DataSetLayoutId } from './page-layouts-set-data-3';
import { STEPS_SET_LAYOUTS, type StepsSetLayoutId } from './page-layouts-set-steps';
import { COMPARE_SET_LAYOUTS, type CompareSetLayoutId } from './page-layouts-set-compare';
import { PEOPLE_SET_LAYOUTS, type PeopleSetLayoutId } from './page-layouts-set-people';
import { SOCIAL_SET_LAYOUTS, type SocialSetLayoutId } from './page-layouts-set-social';
import { EXPLAINERS_SET_LAYOUTS, type ExplainersSetLayoutId } from './page-layouts-set-explainers';
import type { SlideLayoutId } from './slide-layouts';
import { LAYOUT_CATEGORIES, type LayoutCategory, type LayoutCategoryId } from './layout-categories';

export type { LayoutBox } from './page-layout-kit';

// Every layout's id: the infographic layouts' and the slide layouts' (SlideLayoutId).
export type PageLayoutId =
  | SlideLayoutId
  | CoversSetLayoutId
  | IntroSetLayoutId
  | AgendaSetLayoutId
  | ContentSetLayoutId
  | HighlightsSetLayoutId
  | PostersSetLayoutId
  | DataSetLayoutId
  | StepsSetLayoutId
  | CompareSetLayoutId
  | PeopleSetLayoutId
  | SocialSetLayoutId
  | ExplainersSetLayoutId
  | 'title'
  | 'process'
  | 'timeline'
  | 'comparison'
  | 'team'
  | 'checklist'
  | 'event'
  | 'section-divider'
  | 'poster'
  | 'roadmap'
  | 'agenda'
  | 'profile'
  | 'pros-cons'
  | 'before-after'
  | 'feature-matrix'
  | 'cycle'
  | 'funnel';

// The layout picker's categories (docs/specs/007-editor/pages-mode.md "Layouts"), in order: the eleven both
// catalogues share (layout-categories.ts).
export type PageLayoutCategoryId = LayoutCategoryId;

export const PAGE_LAYOUT_CATEGORIES: readonly LayoutCategory[] = LAYOUT_CATEGORIES;

const STEPS = [
  ['Plan', 'Agree the goal and who it is for.'],
  ['Build', 'Make the smallest thing that works.'],
  ['Launch', 'Put it in front of real people.'],
  ['Learn', 'Measure what happened, then go again.'],
] as const;

function process(k: Kit): Element[] {
  const { width: W } = k.box;
  const { u } = k;
  const head = heading(k, 'How it works', 'Four steps from idea to impact.');
  if (!k.wide) return [...head.els, ...verticalSteps(k, head.top, STEPS, (i) => `${i + 1}`)];
  const procH = u * 22;
  const colW = W / STEPS.length;
  return [
    ...head.els,
    k.shape('process', 0, head.top, W, procH, { processSteps: STEPS.map(([name]) => name) }),
    ...STEPS.map(([, note], i) =>
      k.text(i * colW + u, head.top + procH + u * 4, colW - u * 2, u * 24, note, {
        textAlignX: 'center',
      }),
    ),
    k.callout(0, k.box.height - u * 20, W, u * 20, {
      pageTitle: 'Why it works',
      label: 'Small steps, real feedback, and a loop that never stops.',
      textSize: 'md',
    }),
  ];
}

const MILESTONES = [
  ['2022', 'Founded', 'Two people and a spare room.'],
  ['2023', 'First customer', 'A local bakery, still with us.'],
  ['2024', 'Series A', 'Funding to build the team.'],
  ['2025', 'Went global', 'Customers in 48 countries.'],
  ['2026', 'What is next', 'Say where you are heading.'],
] as const;

function timeline(k: Kit): Element[] {
  const { width: W } = k.box;
  const { u } = k;
  const head = heading(k, 'Our journey', 'From a spare room to 48 countries.');
  if (!k.wide) {
    return [
      ...head.els,
      ...verticalSteps(
        k,
        head.top,
        MILESTONES.map(([, name, note]) => [name, note] as const),
        (i) => MILESTONES[i]![0],
        'md',
      ),
    ];
  }
  // One Timeline (docs/specs/009-elements/concept-graphics.md "Timeline"): each milestone's name, and its year as its
  // when, taking turns above and below the spine, in the room between the heading and the stats.
  const statsTop = k.box.height - u * 20;
  return [
    ...head.els,
    k.shape('timeline-rail', 0, head.top, W, Math.max(u * 30, statsTop - u * 4 - head.top), {
      conceptRows: MILESTONES.map(([year, name]) => ({ label: name, note: year })),
    }),
    k.shape('stat-row', 0, k.box.height - u * 20, W, u * 20, {
      borderRadius: 'md',
      stats: [
        { value: '4', caption: 'Years' },
        { value: '48', caption: 'Countries' },
        { value: '120', caption: 'People' },
      ],
    }),
  ];
}

function comparison(k: Kit): Element[] {
  const { width: W, height: H } = k.box;
  const { u } = k;
  const head = heading(k, 'Before and after', 'What changed when we switched.');
  const gap = u * 6;
  const colW = (W - gap) / 2;
  const verdictH = u * 18;
  const rowsTop = head.top + u * 18;
  // The rows share the column down to the verdict, their type growing with the room.
  const rowH = (H - verdictH - u * 6 - rowsTop) / 3;
  const icon = Math.min(u * 10, rowH * 0.6);
  const lineSize = rowH > u * 24 ? 'lg' : 'md';
  const column = (x: number, title: string, iconId: string, lines: string[]) => [
    k.shape('square', x, head.top, colW, u * 12, {
      label: title,
      textBold: true,
      textSize: 'lg',
      borderRadius: 'md',
    }),
    ...lines.flatMap((line, i) => {
      const y = rowsTop + i * rowH;
      return [
        k.shape('icon', x, y, icon, icon, { iconId }),
        k.text(x + icon + u * 4, y, colW - icon - u * 4, rowH - u * 2, line, {
          textSize: lineSize,
        }),
      ];
    }),
  ];
  return [
    ...head.els,
    ...column(0, 'Before', 'clock', [
      'Hours of manual work',
      'Data in five places',
      'Answers next week',
    ]),
    ...column(colW + gap, 'After', 'check-circle', [
      'Done in minutes',
      'One source of truth',
      'Answers right now',
    ]),
    k.callout(0, H - verdictH, W, verdictH, {
      pageTitle: 'The verdict',
      label: 'Sum up the difference in one sentence.',
      textSize: 'md',
    }),
  ];
}

export type PageLayout = {
  id: PageLayoutId;
  label: string;
  category: PageLayoutCategoryId;
  // One line for the picker's tooltip.
  description: string;
  // When this layout is the right one, and when it is not (docs/specs/024-agents/pages-for-agents.md "Layouts"): what
  // an assistant reads, through the MCP and Describe a Page, to pick it.
  whenToUse: string;
  build: (box: LayoutBox) => Element[];
};

const CORE_LAYOUTS: readonly PageLayout[] = [
  {
    id: 'title',
    category: 'intro',
    label: 'Title Page',
    description: 'The title set huge, a lead, a picture and three facts',
    whenToUse:
      'A guide or handout front. Not a yearly report (Report Cover). Fill title (under 8 words), lead, header, three facts.',
    build: buildTitlePage,
  },
  {
    id: 'process',
    category: 'steps',
    label: 'Process',
    description: 'Four numbered steps, each with a note',
    whenToUse: 'Four steps from start to finish, each with a note; use for a simple how it works.',
    build: (b) => process(kit(b)),
  },
  {
    id: 'timeline',
    category: 'time',
    label: 'Timeline',
    description: 'Five dated milestones, each with a note',
    whenToUse: 'Five dated milestones along a line; use for history or what happened when.',
    build: (b) => timeline(kit(b)),
  },
  {
    id: 'comparison',
    category: 'detail',
    label: 'Comparison',
    description: 'Two columns of three points, side by side',
    whenToUse:
      'Two sides compared point by point with a verdict; use for before and after or this or that.',
    build: (b) => comparison(kit(b)),
  },
  {
    id: 'team',
    category: 'closing',
    label: 'Team',
    description: 'Six people, a photo, name and role each',
    whenToUse: 'The people behind the work: six faces, names and roles.',
    build: buildTeam,
  },
  {
    id: 'checklist',
    category: 'steps',
    label: 'Checklist',
    description: 'A checklist and how much of it is done',
    whenToUse: 'A checklist with how much is done; use for a to-do list or readiness check.',
    build: buildChecklist,
  },
  {
    id: 'event',
    category: 'media',
    label: 'Event',
    description: 'An invitation: title, image, when and where, and a call to action',
    whenToUse: 'An invitation to an event: a picture, when and where, and how to come.',
    build: buildEvent,
  },
  {
    id: 'section-divider',
    category: 'intro',
    label: 'Section Divider',
    description: "The part's number huge, its title and every part, this one marked",
    whenToUse:
      'Opens each part of a document. Not the front (Title Page). Fill number, title, a line, Part 2 of 4, the parts.',
    build: buildSectionDivider,
  },
  {
    id: 'poster',
    category: 'media',
    label: 'Poster',
    description: 'A large image, a bold headline and a footer',
    whenToUse: 'A picture-led poster: a large image, a bold headline and one line of detail.',
    build: buildPoster,
  },
  {
    id: 'roadmap',
    category: 'time',
    label: 'Roadmap',
    description: 'Now, Next and Later, three items each',
    whenToUse: 'What comes now, next and later; use for a plan without fixed dates.',
    build: buildRoadmap,
  },
  {
    id: 'profile',
    category: 'detail',
    label: 'Profile',
    description: 'A photo, a name, a short bio and three facts',
    whenToUse: 'One person or thing in detail: a photo, a bio and three facts.',
    build: buildProfile,
  },
  {
    id: 'pros-cons',
    category: 'detail',
    label: 'Pros and Cons',
    description: 'Four pros and four cons side by side, and a verdict',
    whenToUse: 'Four pros and four cons and a verdict; use to weigh one decision.',
    build: buildProsCons,
  },
  {
    id: 'before-after',
    category: 'detail',
    label: 'Before and After',
    description: 'Two panels, an image and three points each, and the change in one figure',
    whenToUse: 'Two panels showing what changed, with the change in one figure.',
    build: buildBeforeAfter,
  },
  {
    id: 'feature-matrix',
    category: 'detail',
    label: 'Feature Matrix',
    description: 'Three options against five features, ticks and dashes, one recommended',
    whenToUse: 'Three options against five features, ticks and crosses, one recommended.',
    build: buildFeatureMatrix,
  },
  {
    id: 'cycle',
    category: 'steps',
    label: 'Cycle',
    description: 'Four stages round a loop, each with an icon and a note',
    whenToUse: 'Four stages that repeat in a loop; use when the end feeds back into the start.',
    build: buildCycle,
  },
  {
    id: 'funnel',
    category: 'steps',
    label: 'Funnel',
    description: 'Four narrowing stages and the conversion between them',
    whenToUse:
      'Four narrowing stages and the conversion between them; use for a sales or sign-up funnel.',
    build: buildFunnel,
  },
];

// The core layouts, then each category's further set, the picker showing them by category.
export const PAGE_LAYOUTS: readonly PageLayout[] = [
  ...CORE_LAYOUTS,
  ...COVERS_SET_LAYOUTS,
  ...INTRO_SET_LAYOUTS,
  ...AGENDA_SET_LAYOUTS,
  ...CONTENT_SET_LAYOUTS,
  ...HIGHLIGHTS_SET_LAYOUTS,
  ...POSTERS_SET_LAYOUTS,
  ...DATA_SET_LAYOUTS,
  ...STEPS_SET_LAYOUTS,
  ...COMPARE_SET_LAYOUTS,
  ...PEOPLE_SET_LAYOUTS,
  ...SOCIAL_SET_LAYOUTS,
  ...EXPLAINERS_SET_LAYOUTS,
];
