// Page layouts (docs/specs/007-editor/pages-mode.md "Layouts"): ready-made arrangements put
// onto ONE Infographic page, to start from and then edit. Pure builders: the page's content box (the
// page less its margins) in, ordinary elements out, laid out in proportions of the box so a layout
// fits every size and orientation. Elements carry no colours of their own: the tab's theme paints
// them, and a dark page inks them light. A "wide" box (landscape, a slide) gets a side-by-side
// arrangement where a stack would be squashed.
import type { Element } from '@livedocuments/document';
import type { LayoutBox } from './page-layout-kit';
import { buildTeam } from './page-layouts-extra';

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
import { DETAIL_SET_LAYOUTS, type DetailSetLayoutId } from './page-layouts-set-detail';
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
  | DetailSetLayoutId
  | 'title'
  | 'team'
  | 'section-divider'
  | 'agenda';

// The layout picker's categories (docs/specs/007-editor/pages-mode.md "Layouts"), in order: the eleven both
// catalogues share (layout-categories.ts).
export type PageLayoutCategoryId = LayoutCategoryId;

export const PAGE_LAYOUT_CATEGORIES: readonly LayoutCategory[] = LAYOUT_CATEGORIES;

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
  ...DETAIL_SET_LAYOUTS,
];
