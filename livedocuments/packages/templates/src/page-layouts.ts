// Page layouts (docs/specs/007-editor/pages-mode.md "Layouts"): ready-made arrangements put
// onto ONE Infographic page, to start from and then edit. Pure builders: the page's content box (the
// page less its margins) in, ordinary elements out, laid out in proportions of the box so a layout
// fits every size and orientation. Elements carry no colours of their own: the tab's theme paints
// them, and a dark page inks them light. A "wide" box (landscape, a slide) gets a side-by-side
// arrangement where a stack would be squashed.
import type { Element } from '@livedocuments/document';
import { heading, kit, type Kit, type LayoutBox } from './page-layout-kit';
import { buildTeam } from './page-layouts-extra';
import { buildProfile } from './page-layouts-more';

import { buildBeforeAfter, buildFeatureMatrix, buildProsCons } from './page-layouts-compare';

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
import { MEDIA_SET_LAYOUTS, type MediaSetLayoutId } from './page-layouts-set-media-3';
import { POSTERS_SET_LAYOUTS, type PostersSetLayoutId } from './page-layouts-set-posters';
import { DATA_SET_LAYOUTS, type DataSetLayoutId } from './page-layouts-set-data-3';
import { STEPS_SET_LAYOUTS, type StepsSetLayoutId } from './page-layouts-set-steps-3';
import { TIME_SET_LAYOUTS, type TimeSetLayoutId } from './page-layouts-set-time';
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
  | MediaSetLayoutId
  | PostersSetLayoutId
  | DataSetLayoutId
  | StepsSetLayoutId
  | TimeSetLayoutId
  | CompareSetLayoutId
  | PeopleSetLayoutId
  | SocialSetLayoutId
  | ExplainersSetLayoutId
  | 'title'
  | 'comparison'
  | 'team'
  | 'section-divider'
  | 'agenda'
  | 'profile'
  | 'pros-cons'
  | 'before-after'
  | 'feature-matrix';

// The layout picker's categories (docs/specs/007-editor/pages-mode.md "Layouts"), in order: the eleven both
// catalogues share (layout-categories.ts).
export type PageLayoutCategoryId = LayoutCategoryId;

export const PAGE_LAYOUT_CATEGORIES: readonly LayoutCategory[] = LAYOUT_CATEGORIES;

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
    id: 'section-divider',
    category: 'intro',
    label: 'Section Divider',
    description: "The part's number huge, its title and every part, this one marked",
    whenToUse:
      'Opens each part of a document. Not the front (Title Page). Fill number, title, a line, Part 2 of 4, the parts.',
    build: buildSectionDivider,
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
];

// The core layouts, then each category's further set, the picker showing them by category.
export const PAGE_LAYOUTS: readonly PageLayout[] = [
  ...CORE_LAYOUTS,
  ...COVERS_SET_LAYOUTS,
  ...INTRO_SET_LAYOUTS,
  ...AGENDA_SET_LAYOUTS,
  ...CONTENT_SET_LAYOUTS,
  ...HIGHLIGHTS_SET_LAYOUTS,
  ...MEDIA_SET_LAYOUTS,
  ...POSTERS_SET_LAYOUTS,
  ...DATA_SET_LAYOUTS,
  ...STEPS_SET_LAYOUTS,
  ...TIME_SET_LAYOUTS,
  ...COMPARE_SET_LAYOUTS,
  ...PEOPLE_SET_LAYOUTS,
  ...SOCIAL_SET_LAYOUTS,
  ...EXPLAINERS_SET_LAYOUTS,
];
