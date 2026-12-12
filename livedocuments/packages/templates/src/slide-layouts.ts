// Slide layouts (docs/specs/007-editor/pages-mode.md "Slide layouts"): the layouts a slide page starts from, filed
// under the eleven categories both catalogues share (layout-categories.ts). The slide catalogue is its own: no id is
// also an infographic layout's (Work Tracker 1728), and the layouts it began by reusing are slide-owned copies
// (slide-layouts-carried-*.ts). A few are built here, the rest in the category files (slide-layouts-intro.ts and its
// siblings). Pure builders: the slide's content box in, ordinary themed elements out, in proportions of the box so a
// 16:9 and a 4:3 slide both fit. Type is sized up for reading across a room.
import type { Element } from '@livedocuments/document';
import { heading, kit, type Kit, type LayoutBox } from './page-layout-kit';
import { bullets, slideType } from './slide-layout-kit';
import {
  bigChartSlide,
  chartInsightsSlide,
  goalsProgressSlide,
  threeStatsSlide,
} from './slide-layouts-data';
import { agendaGridSlide, objectivesSlide } from './slide-layouts-openers';
import { INTRO_SLIDE_LAYOUTS, type IntroSlideLayoutId } from './slide-layouts-intro';
import {
  slideChartStory,
  slideBigNumber,
  slideKeyStats,
  slideKpiDashboard,
} from './slide-layouts-carried-figures';
import { slideComparison, slideMarketShare } from './slide-layouts-carried-compare';
import {
  slideCycle,
  slideFunnel,
  slideProcess,
  slideTimeline,
} from './slide-layouts-carried-steps';
import {
  slideAgenda,
  slideProjectPlan,
  slideQuote,
  slideRoadmap,
  slideTeam,
} from './slide-layouts-carried-plans';
import type { LayoutCategoryId } from './layout-categories';
import {
  fourIdeasSlide,
  fullImageSlide,
  takeawaySlide,
  threePointsSlide,
} from './slide-layouts-content';
import {
  heroImageSlide,
  imageBandSlide,
  imageMosaicSlide,
  imageSideCardSlide,
  quoteImageSlide,
  splitImageLeftSlide,
  splitImageRightSlide,
  threeImagesSlide,
  twoImagesSlide,
} from './slide-layouts-pictures';
import {
  agendaImageSlide,
  compareCardsSlide,
  sidebarTitleSlide,
  statImageSlide,
  teamThreeSlide,
  titleOnlySlide,
} from './slide-layouts-designed';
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

import { logoStripSlide } from './slide-layouts-logos';

export { slideType } from './slide-layout-kit';
import { pricingTableSlide, testimonialSlide } from './slide-layouts-proof';
import { PAGE_LAYOUT_CATEGORIES, type PageLayout, type PageLayoutId } from './page-layouts';

export type SlideLayoutId =
  | IntroSlideLayoutId
  | 'slide-bullets'
  | 'slide-two-columns'
  | 'slide-image-text'
  | 'slide-statement'
  | 'slide-closing'
  | 'slide-objectives'
  | 'slide-agenda-grid'
  | 'slide-three-points'
  | 'slide-full-image'
  | 'slide-takeaway'
  | 'slide-logos'
  | 'slide-four-ideas'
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
  | 'slide-split-image-right'
  | 'slide-split-image-left'
  | 'slide-image-band'
  | 'slide-hero-image'
  | 'slide-image-side-card'
  | 'slide-three-images'
  | 'slide-two-images'
  | 'slide-image-mosaic'
  | 'slide-quote-image'
  | 'slide-agenda-image'
  | 'slide-sidebar-title'
  | 'slide-compare-cards'
  | 'slide-title-only'
  | 'slide-stat-image'
  | 'slide-team-three'
  | 'slide-testimonial'
  | 'slide-pricing-table'
  // The slide-owned copies of what were infographic layouts (slide-layouts-carried-*.ts).
  | 'slide-agenda'
  | 'slide-quote'
  | 'slide-big-number'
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

function bulletsSlide(k: Kit): Element[] {
  const { width: W, height: H } = k.box;
  const head = heading(k, 'Slide title');
  return [
    ...head.els,
    ...bullets(k, 0, head.top, W * 0.9, H - head.top, [
      'Lead with the point you most want remembered',
      'Keep each line to a single idea',
      'Back it with a number or an example',
      'Say what changes because of it',
      'End on what you need from the room',
    ]),
  ];
}

function twoColumnsSlide(k: Kit): Element[] {
  const { width: W, height: H } = k.box;
  const { u } = k;
  const head = heading(k, 'Two sides of the story');
  const gap = u * 8;
  const colW = (W - gap) / 2;
  const column = (x: number, title: string, lines: string[]) => [
    k.text(x, head.top, colW, u * 9, title, { ...slideType(k, 5), textBold: true }),
    ...bullets(k, x, head.top + u * 12, colW, H - head.top - u * 12, lines),
  ];
  return [
    ...head.els,
    ...column(0, 'Today', ['Where we stand', 'What holds us back', 'What it costs']),
    ...column(colW + gap, 'Tomorrow', ['Where we are going', 'What unlocks it', 'What it earns']),
  ];
}

function imageTextSlide(k: Kit): Element[] {
  const { width: W, height: H } = k.box;
  const { u } = k;
  const imageW = W * 0.46;
  const x = imageW + u * 8;
  const w = W - x;
  return [
    k.image(0, 0, imageW, H),
    k.title(x, H * 0.08, w, u * 11, 'The picture says it'),
    k.text(
      x,
      H * 0.08 + u * 14,
      w,
      u * 14,
      'One line on what to notice in the image.',
      slideType(k),
    ),
    ...bullets(k, x, H * 0.08 + u * 32, w, H * 0.92 - u * 32, [
      'A first detail',
      'A second detail',
      'What it means',
    ]),
  ];
}

function statementSlide(k: Kit): Element[] {
  const { width: W, height: H } = k.box;
  const { u } = k;
  const textH = H * 0.42;
  const top = (H - textH - u * 14) / 2;
  return [
    k.text(W * 0.06, top, W * 0.88, textH, 'One sentence that changes how the room sees it.', {
      ...slideType(k, 9),
      textBold: true,
      textAlignX: 'center',
      textAlignY: 'middle',
    }),
    k.text(W * 0.15, top + textH + u * 4, W * 0.7, u * 10, 'The line that backs it up.', {
      ...slideType(k),
      textAlignX: 'center',
    }),
  ];
}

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

// Every slide layout, in category order: the Intro ones first (slide-layouts-intro.ts), then the rest.
export const SLIDE_LAYOUTS: readonly SlideLayout[] = [
  ...INTRO_SLIDE_LAYOUTS,
  own(
    'slide-objectives',
    'agenda',
    'Objectives',
    'Three numbered cards: what the room will leave with',
    'Use near the start to say what the audience will be able to do by the end; three outcomes.',
    objectivesSlide,
  ),
  own(
    'slide-agenda-grid',
    'agenda',
    'Agenda Grid',
    'Four numbered parts on cards, each with its time',
    'Use for a short running order of four parts with their times.',
    agendaGridSlide,
  ),
  own(
    'slide-agenda-image',
    'agenda',
    'Agenda and Image',
    'A picture down the left edge, four numbered parts beside it',
    'Use for a four-part running order when you have a photo that sets the scene.',
    agendaImageSlide,
  ),
  copied(
    'slide-agenda',
    'agenda',
    'Agenda',
    'Six timed items, each with a note',
    'Use for a longer running order where each part has a time and a note.',
    slideAgenda,
  ),
  own(
    'slide-bullets',
    'content',
    'Title and Bullets',
    'A title over five bullet points',
    'Use for up to five short points under one heading; prefer a more visual layout when the points are figures, steps or a comparison.',
    bulletsSlide,
  ),
  own(
    'slide-two-columns',
    'content',
    'Two Columns',
    'A title over two columns of bullet points',
    'Use to set two groups of points side by side, such as today and tomorrow.',
    twoColumnsSlide,
  ),
  own(
    'slide-image-text',
    'content',
    'Image and Text',
    'An image on the left, a title and points on the right',
    'Use when one picture supports three points.',
    imageTextSlide,
  ),
  own(
    'slide-three-points',
    'content',
    'Three Points',
    'Three icons, each with a heading and a line',
    'Use for three ideas of equal weight, each a heading and one line.',
    threePointsSlide,
  ),
  own(
    'slide-four-ideas',
    'content',
    'Four Ideas',
    'Four cards, two by two, each an icon and a line',
    'Use for four ideas of equal weight, each a short line.',
    fourIdeasSlide,
  ),
  own(
    'slide-title-only',
    'content',
    'Title Only',
    'A title and a lead line, the rest of the slide yours',
    'Use when you will add your own content (a screenshot, a diagram) under a title.',
    titleOnlySlide,
  ),
  own(
    'slide-sidebar-title',
    'content',
    'Sidebar Title',
    'A panel down the left edge holding the title, five points beside it',
    'Use for five points under a title that should stand apart.',
    sidebarTitleSlide,
  ),
  own(
    'slide-statement',
    'highlights',
    'Statement',
    'One sentence set very large, and a line under it',
    'Use for the one sentence the room must remember; one idea only.',
    statementSlide,
  ),
  own(
    'slide-takeaway',
    'highlights',
    'Key Takeaway',
    'The one thing to remember on a card, and why',
    'Use to land the main point of a section with three reasons behind it.',
    takeawaySlide,
  ),
  copied(
    'slide-quote',
    'highlights',
    'Quote',
    'A big quote and who said it',
    'Use when the words of someone else make the point; one quote with a name and role.',
    slideQuote,
  ),
  own(
    'slide-testimonial',
    'highlights',
    'Testimonials',
    'Two customers in their own words, each with a portrait, name and role',
    'Use for proof from two customers in their own words.',
    testimonialSlide,
  ),
  own(
    'slide-logos',
    'highlights',
    'Logo Strip',
    'Who trusts you: six logos in grey, evenly spaced',
    'Use to show the customers or partners who back you, by their logos.',
    logoStripSlide,
  ),
  own(
    'slide-split-image-right',
    'media',
    'Text and Picture',
    'Words on the left, a picture filling the right half to the edges',
    'Use when a strong photo carries half the message beside a title and three points.',
    splitImageRightSlide,
  ),
  own(
    'slide-split-image-left',
    'media',
    'Picture and Text',
    'A picture filling the left to the edges, words on the right',
    'Use when a strong photo leads, with a title and three points beside it.',
    splitImageLeftSlide,
  ),
  own(
    'slide-hero-image',
    'media',
    'Hero Picture',
    'A picture filling the slide, darkened, a large title over it',
    'Use for a dramatic photo with a short title over it; keep the words few.',
    heroImageSlide,
  ),
  own(
    'slide-full-image',
    'media',
    'Full Image',
    'A picture filling the slide under a caption card',
    'Use to let one photo fill the slide with a short caption.',
    fullImageSlide,
  ),
  own(
    'slide-image-band',
    'media',
    'Picture Band',
    'A picture across the top edge, a title and a paragraph under it',
    'Use for a wide photo above a title and a short paragraph.',
    imageBandSlide,
  ),
  own(
    'slide-image-side-card',
    'media',
    'Picture and Card',
    'A picture filling the slide, a card of points on its right',
    'Use for a photo that fills the slide with three points on a card.',
    imageSideCardSlide,
  ),
  own(
    'slide-quote-image',
    'media',
    'Quote and Picture',
    'A quote and who said it, a picture filling the right',
    'Use for a quote with a photo of the person or place.',
    quoteImageSlide,
  ),
  own(
    'slide-two-images',
    'media',
    'Two Pictures',
    'Two pictures side by side, a caption under each',
    'Use to set two photos side by side, each with a caption.',
    twoImagesSlide,
  ),
  own(
    'slide-three-images',
    'media',
    'Three Pictures',
    'Three pictures side by side, a caption under each',
    'Use for three photos side by side, each with a caption.',
    threeImagesSlide,
  ),
  own(
    'slide-image-mosaic',
    'media',
    'Picture Mosaic',
    'A title beside one large picture and two small ones',
    'Use for a set of three photos with a title and a line.',
    imageMosaicSlide,
  ),
  copied(
    'slide-big-number',
    'data',
    'Big Number',
    'One huge figure, its caption and a short paragraph',
    'Use for one figure that matters, with what it means.',
    slideBigNumber,
  ),
  own(
    'slide-stat-image',
    'data',
    'Number and Picture',
    'A picture down the left edge, one large figure beside it',
    'Use for one figure with a photo that gives it a face.',
    statImageSlide,
  ),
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
