// Slide layouts (docs/specs/007-editor/pages-mode.md "Slide layouts"): the layouts a slide page starts from, filed
// under the eleven categories both catalogues share (layout-categories.ts). The slide catalogue is its own: no id is
// also an infographic layout's (Work Tracker 1728), and the layouts it began by reusing are slide-owned copies
// (slide-layouts-carried-*.ts). A few are built here, the rest in the category files (slide-layouts-intro.ts,
// slide-layouts-agenda.ts, slide-layouts-explain.ts and their siblings). Pure builders: the slide's content box in, ordinary themed elements out, in proportions of the box so a
// 16:9 and a 4:3 slide both fit. Type is sized up for reading across a room.
import type { Element } from '@livedocuments/document';
import { kit, type Kit, type LayoutBox } from './page-layout-kit';
import { slideType } from './slide-layout-kit';
import {
  bigChartSlide,
  chartInsightsSlide,
  goalsProgressSlide,
  threeStatsSlide,
} from './slide-layouts-data';
import { INTRO_SLIDE_LAYOUTS, type IntroSlideLayoutId } from './slide-layouts-intro';
import { AGENDA_SLIDE_LAYOUTS, type AgendaSlideLayoutId } from './slide-layouts-agenda';
import { CONTENT_SLIDE_LAYOUTS, type ContentSlideLayoutId } from './slide-layouts-explain';
import { HIGHLIGHTS_SLIDE_LAYOUTS, type HighlightsSlideLayoutId } from './slide-layouts-highlights';
import { slideChartStory, slideKeyStats, slideKpiDashboard } from './slide-layouts-carried-figures';
import { slideComparison, slideMarketShare } from './slide-layouts-carried-compare';
import {
  slideCycle,
  slideFunnel,
  slideProcess,
  slideTimeline,
} from './slide-layouts-carried-steps';
import { slideProjectPlan, slideRoadmap, slideTeam } from './slide-layouts-carried-plans';
import type { LayoutCategoryId } from './layout-categories';
import { MEDIA_SLIDE_LAYOUTS, type MediaSlideLayoutId } from './slide-layouts-media';
import { compareCardsSlide, teamThreeSlide } from './slide-layouts-designed';
import { milestonesSlide, nowNextLaterSlide, processFlowSlide } from './slide-layouts-steps';
import {
  callToActionSlide,
  contactSlide,
  nextStepsSlide,
  questionsSlide,
  resourcesSlide,
  summarySlide,
  thanksImageSlide,
} from './slide-layouts-closers';

export { slideType } from './slide-layout-kit';
import { pricingTableSlide } from './slide-layouts-proof';
import { PAGE_LAYOUT_CATEGORIES, type PageLayout, type PageLayoutId } from './page-layouts';

export type SlideLayoutId =
  | IntroSlideLayoutId
  | AgendaSlideLayoutId
  | MediaSlideLayoutId
  | ContentSlideLayoutId
  | HighlightsSlideLayoutId
  | 'slide-closing'
  | 'slide-three-stats'
  | 'slide-big-chart'
  | 'slide-chart-insights'
  | 'slide-goals'
  | 'slide-process-flow'
  | 'slide-milestones'
  | 'slide-now-next-later'
  | 'slide-summary'
  | 'slide-cta'
  | 'slide-next-steps'
  | 'slide-contact'
  | 'slide-questions'
  | 'slide-thanks-image'
  | 'slide-resources'
  | 'slide-compare-cards'
  | 'slide-team-three'
  | 'slide-pricing-table'
  // The slide-owned copies of what were infographic layouts (slide-layouts-carried-*.ts).
  | 'slide-key-stats'
  | 'slide-chart-story'
  | 'slide-comparison'
  | 'slide-kpi-dashboard'
  | 'slide-market-share'
  | 'slide-process'
  | 'slide-timeline'
  | 'slide-roadmap'
  | 'slide-funnel'
  | 'slide-cycle'
  | 'slide-project-plan'
  | 'slide-team';

// The slide catalogue's categories: the eleven both catalogues share, in order.
export const SLIDE_LAYOUT_CATEGORIES = PAGE_LAYOUT_CATEGORIES;

function closingSlide(k: Kit): Element[] {
  const { width: W, height: H } = k.box;
  const { u } = k;
  const top = H * 0.24;
  return [
    k.title(0, top, W * 0.7, u * 22, 'Thank you'),
    k.text(0, top + u * 29, W * 0.7, u * 11, 'Questions?', { ...slideType(k, 6), textBold: true }),
    k.text(0, H - u * 7, W * 0.7, u * 7, 'your.name@example.com · example.com', {
      ...slideType(k, 3.2),
      textAlignY: 'bottom',
    }),
  ];
}

type SlideLayout = Omit<PageLayout, 'id' | 'category'> & {
  id: PageLayoutId;
  category: LayoutCategoryId;
};

const own = (
  id: SlideLayoutId,
  category: LayoutCategoryId,
  label: string,
  description: string,
  whenToUse: string,
  build: (k: Kit) => Element[],
): SlideLayout => ({
  id,
  category,
  label,
  description,
  whenToUse,
  build: (b: LayoutBox) => build(kit(b)),
});

// A slide-owned copy of what began as an infographic layout: its builder already takes the box.
const copied = (
  id: SlideLayoutId,
  category: LayoutCategoryId,
  label: string,
  description: string,
  whenToUse: string,
  build: (b: LayoutBox) => Element[],
): SlideLayout => ({ id, category, label, description, whenToUse, build });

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
  own(
    'slide-three-stats',
    'data',
    'Three Big Numbers',
    'Three figures across, a caption and note under each',
    'Use for three headline figures of equal weight.',
    threeStatsSlide,
  ),
  copied(
    'slide-key-stats',
    'data',
    'Key Stats',
    'Two rows of three figures and a takeaway',
    'Use for a summary of six figures and what they mean.',
    slideKeyStats,
  ),
  copied(
    'slide-chart-story',
    'data',
    'Chart Story',
    'A bar chart, a progress ring and three takeaways',
    'Use when a bar chart and three takeaways tell the story.',
    slideChartStory,
  ),
  own(
    'slide-big-chart',
    'data',
    'Big Chart',
    'A full-height bar chart and its headline figure',
    'Use for one chart that needs the room, with its headline figure.',
    bigChartSlide,
  ),
  own(
    'slide-chart-insights',
    'data',
    'Chart and Insights',
    'A trend beside three numbered insights',
    'Use for a trend over time with three things it shows.',
    chartInsightsSlide,
  ),
  own(
    'slide-goals',
    'data',
    'Goals Progress',
    'Three progress rings against their targets',
    'Use for progress on three goals against their targets.',
    goalsProgressSlide,
  ),
  copied(
    'slide-kpi-dashboard',
    'data',
    'KPI Dashboard',
    'Four metric cards, each a figure, its change and a sparkline',
    'Use for a regular check of four metrics and how they moved.',
    slideKpiDashboard,
  ),
  copied(
    'slide-market-share',
    'data',
    'Market Share',
    'A doughnut of who holds what, a table of shares and how they moved',
    'Use for shares of a market and how they moved.',
    slideMarketShare,
  ),
  copied(
    'slide-process',
    'steps',
    'Process',
    'Four numbered steps, each with a note',
    'Use for four steps from start to finish.',
    slideProcess,
  ),
  own(
    'slide-process-flow',
    'steps',
    'Process Flow',
    'Four steps as pills joined by arrows, a note under each',
    'Use for four steps in a flow, each with a note.',
    processFlowSlide,
  ),
  copied(
    'slide-funnel',
    'steps',
    'Funnel',
    'Four narrowing stages and the conversion between them',
    'Use for a funnel: stages that narrow and the conversion between them.',
    slideFunnel,
  ),
  copied(
    'slide-cycle',
    'steps',
    'Cycle',
    'Four stages round a loop, each with an icon and a note',
    'Use for four stages that repeat in a loop.',
    slideCycle,
  ),
  copied(
    'slide-timeline',
    'time',
    'Timeline',
    'Five dated milestones, each with a note',
    'Use for five dated milestones: history or what happened when.',
    slideTimeline,
  ),
  own(
    'slide-milestones',
    'time',
    'Milestones',
    'Five years along a rail, what happened under each',
    'Use for five years or dates along a rail.',
    milestonesSlide,
  ),
  copied(
    'slide-roadmap',
    'time',
    'Roadmap',
    'Now, Next and Later, three items each',
    'Use for a plan in three horizons without fixed dates.',
    slideRoadmap,
  ),
  own(
    'slide-now-next-later',
    'time',
    'Now, Next, Later',
    'A roadmap in three columns of cards',
    'Use for now, next and later as three columns of points.',
    nowNextLaterSlide,
  ),
  copied(
    'slide-project-plan',
    'time',
    'Project Plan',
    'Workstreams as bars across six weeks, a launch milestone and today',
    'Use for a dated schedule of workstreams.',
    slideProjectPlan,
  ),
  copied(
    'slide-comparison',
    'detail',
    'Comparison',
    'Two columns of three points, side by side',
    'Use to compare two things point by point, with a verdict.',
    slideComparison,
  ),
  own(
    'slide-compare-cards',
    'detail',
    'Compare Two',
    'Two options on cards side by side, a "vs" between',
    'Use to set two options against each other.',
    compareCardsSlide,
  ),
  own(
    'slide-pricing-table',
    'detail',
    'Pricing Table',
    'Plans compared feature by feature in ticks and crosses, the recommended one highlighted',
    'Use to compare plans or options feature by feature in a table.',
    pricingTableSlide,
  ),
  own(
    'slide-summary',
    'closing',
    'Summary',
    'Three numbered takeaways to end on',
    'Use near the end to restate three takeaways.',
    summarySlide,
  ),
  own(
    'slide-cta',
    'closing',
    'Call to Action',
    'One bold ask, a button and where to start',
    'Use to end on one clear ask of the audience.',
    callToActionSlide,
  ),
  own(
    'slide-next-steps',
    'closing',
    'Next Steps',
    'Four actions with who owns each and by when',
    'Use to end a meeting with four actions, owners and dates.',
    nextStepsSlide,
  ),
  copied(
    'slide-team',
    'closing',
    'Team',
    'Six people, a photo, name and role each',
    'Use to show the six people behind the work.',
    slideTeam,
  ),
  own(
    'slide-team-three',
    'closing',
    'Team of Three',
    'Three round photos, each a name, a role and a line',
    'Use to introduce three people, each with a line.',
    teamThreeSlide,
  ),
  own(
    'slide-contact',
    'closing',
    'Contact',
    'A round photo, name and where to find them',
    'Use to say how to reach the speaker after the talk.',
    contactSlide,
  ),
  own(
    'slide-questions',
    'closing',
    'Questions',
    'Questions set large under an icon',
    'Use to open the floor to questions.',
    questionsSlide,
  ),
  own(
    'slide-closing',
    'closing',
    'Thank You',
    'A thank you, a call for questions and a contact line',
    'Use as the last slide: thanks, questions and a contact line.',
    closingSlide,
  ),
  own(
    'slide-thanks-image',
    'closing',
    'Thank You and Image',
    'A thank you beside a full-height picture',
    'Use as the last slide with a photo beside the thanks.',
    thanksImageSlide,
  ),
  own(
    'slide-resources',
    'closing',
    'Resources',
    'Four links to read further, each with an icon',
    'Use to end with four places to learn more.',
    resourcesSlide,
  ),
];
