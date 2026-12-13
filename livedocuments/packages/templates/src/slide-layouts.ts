// Slide layouts (docs/specs/007-editor/pages-mode.md "Slide layouts"): the layouts a slide page starts from, filed
// under the eleven categories both catalogues share (layout-categories.ts). The slide catalogue is its own: no id is
// also an infographic layout's (Work Tracker 1728). Each is built in its category's file (slide-layouts-intro.ts,
// slide-layouts-agenda.ts, slide-layouts-explain.ts, slide-layouts-time.ts, slide-layouts-design.ts, slide-layouts-detail.ts, slide-layouts-posters.ts, slide-layouts-closing.ts and their siblings). Pure builders: the slide's content box in, ordinary themed elements out, in proportions of the box so a
// 16:9 and a 4:3 slide both fit. Type is sized up for reading across a room.
import { DATA_SLIDE_LAYOUTS, type DataSlideLayoutId } from './slide-layouts-data';
import { INTRO_SLIDE_LAYOUTS, type IntroSlideLayoutId } from './slide-layouts-intro';
import { AGENDA_SLIDE_LAYOUTS, type AgendaSlideLayoutId } from './slide-layouts-agenda';
import { CONTENT_SLIDE_LAYOUTS, type ContentSlideLayoutId } from './slide-layouts-explain';
import { HIGHLIGHTS_SLIDE_LAYOUTS, type HighlightsSlideLayoutId } from './slide-layouts-highlights';
import { STEPS_SLIDE_LAYOUTS, type StepsSlideLayoutId } from './slide-layouts-steps';
import { TIME_SLIDE_LAYOUTS, type TimeSlideLayoutId } from './slide-layouts-time';
import { DESIGN_SLIDE_LAYOUTS, type DesignSlideLayoutId } from './slide-layouts-design';
import { DETAIL_SLIDE_LAYOUTS, type DetailSlideLayoutId } from './slide-layouts-detail';
import { CLOSING_SLIDE_LAYOUTS, type ClosingSlideLayoutId } from './slide-layouts-closing';
import type { LayoutCategoryId } from './layout-categories';
import { MEDIA_SLIDE_LAYOUTS, type MediaSlideLayoutId } from './slide-layouts-media';
import { POSTER_SLIDE_LAYOUTS, type PosterSlideLayoutId } from './slide-layouts-posters';

export { slideType } from './slide-layout-kit';
import { PAGE_LAYOUT_CATEGORIES, type PageLayout, type PageLayoutId } from './page-layouts';

export type SlideLayoutId =
  | IntroSlideLayoutId
  | AgendaSlideLayoutId
  | MediaSlideLayoutId
  | PosterSlideLayoutId
  | ContentSlideLayoutId
  | HighlightsSlideLayoutId
  | DataSlideLayoutId
  | StepsSlideLayoutId
  | TimeSlideLayoutId
  | DesignSlideLayoutId
  | DetailSlideLayoutId
  | ClosingSlideLayoutId;

// The slide catalogue's categories: the eleven both catalogues share, in order.
export const SLIDE_LAYOUT_CATEGORIES = PAGE_LAYOUT_CATEGORIES;

type SlideLayout = Omit<PageLayout, 'id' | 'category'> & {
  id: PageLayoutId;
  category: LayoutCategoryId;
};

// Every slide layout, in category order: the Intro ones first (slide-layouts-intro.ts), the Agenda ones
// (slide-layouts-agenda.ts), the Content ones (slide-layouts-explain.ts), the Media ones in their place
// (slide-layouts-media.ts), then the rest.
export const SLIDE_LAYOUTS: readonly SlideLayout[] = [
  ...INTRO_SLIDE_LAYOUTS,
  ...AGENDA_SLIDE_LAYOUTS,
  ...CONTENT_SLIDE_LAYOUTS,
  // The Highlights ones (slide-layouts-highlights.ts), then the Media ones (slide-layouts-media.ts).
  ...HIGHLIGHTS_SLIDE_LAYOUTS,
  ...MEDIA_SLIDE_LAYOUTS,
  // The posters and social graphics, filed under Media after the photo slides (slide-layouts-posters.ts).
  ...POSTER_SLIDE_LAYOUTS,
  ...DATA_SLIDE_LAYOUTS,
  // The Steps ones (slide-layouts-steps.ts).
  ...STEPS_SLIDE_LAYOUTS,
  // The Time ones (slide-layouts-time.ts).
  ...TIME_SLIDE_LAYOUTS,
  // The Design ones (slide-layouts-design.ts).
  ...DESIGN_SLIDE_LAYOUTS,
  // The Detail ones (slide-layouts-detail.ts).
  ...DETAIL_SLIDE_LAYOUTS,
  // The Closing ones (slide-layouts-closing.ts).
  ...CLOSING_SLIDE_LAYOUTS,
];
