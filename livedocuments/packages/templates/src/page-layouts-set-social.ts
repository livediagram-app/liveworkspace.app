// More Social layouts (docs/specs/007-editor/pages-mode.md "Layouts"), each filed by its job:
// pure builders on the shared kit (page-layout-kit.ts), laid out in proportions of the page's
// content box so each fits every size and orientation, in the tab's theme. Posts for Instagram,
// LinkedIn, X and stories: one clear message each, in big type, built first for Square, Portrait
// post (4:5) and Story (9:16) pages.
import type { PageLayout } from './page-layouts';
import {
  buildCarouselCover,
  buildCountdown,
  buildMilestone,
  buildTipOfTheDay,
  buildWelcome,
} from './page-layouts-set-social-2';
import {
  buildBehindTheScenes,
  buildGiveaway,
  buildProductSpotlight,
  buildWebinar,
} from './page-layouts-set-social-3';

export type SocialSetLayoutId =
  | 'tip-of-the-day'
  | 'milestone'
  | 'countdown'
  | 'welcome'
  | 'carousel-cover'
  | 'product-spotlight'
  | 'behind-the-scenes'
  | 'giveaway'
  | 'webinar';

export const SOCIAL_SET_LAYOUTS: readonly PageLayout[] = [
  {
    id: 'carousel-cover',
    category: 'intro',
    label: 'Carousel Cover',
    description: 'A big hook over several lines, a teaser and a swipe cue',
    whenToUse:
      'The first card of a social carousel: one hook that makes people swipe; not for detail.',
    build: buildCarouselCover,
  },
  {
    id: 'tip-of-the-day',
    category: 'content',
    label: 'Tip of the Day',
    description: 'A numbered tip set large and three reasons it works',
    whenToUse: 'One tip set large with three reasons it works; use for a single habit or trick.',
    build: buildTipOfTheDay,
  },
  {
    id: 'milestone',
    category: 'highlights',
    label: 'Milestone',
    description: 'A follower milestone set huge, a thank-you and the climb as a chart',
    whenToUse: 'Celebrates a number reached (followers, customers, years) and how you got there.',
    build: buildMilestone,
  },
  {
    id: 'behind-the-scenes',
    category: 'media',
    label: 'Behind the Scenes',
    description: 'A title and a mosaic of three photos, each naming a step',
    whenToUse: 'Shows how something was made in three captioned photos.',
    build: buildBehindTheScenes,
  },
  {
    id: 'countdown',
    category: 'highlights',
    label: 'Countdown',
    description: 'Days, hours and minutes to go in tiles, the date and a reminder button',
    whenToUse: 'Counts down to a launch or event in days, hours and minutes, with a reminder.',
    build: buildCountdown,
  },
  {
    id: 'product-spotlight',
    category: 'highlights',
    label: 'Product Spotlight',
    description: 'A product photo with its price badge, a rating and a Shop now button',
    whenToUse: 'Shows off one product with its price, rating and a button to buy.',
    build: buildProductSpotlight,
  },
  {
    id: 'giveaway',
    category: 'media',
    label: 'Giveaway',
    description: 'The prize with a WIN star, three steps to enter and the small print',
    whenToUse: 'A competition: the prize, three steps to enter and the small print.',
    build: buildGiveaway,
  },
  {
    id: 'welcome',
    category: 'highlights',
    label: 'Welcome Aboard',
    description: 'A new hire: a round photo, name, role and three fun facts',
    whenToUse: 'Welcomes a new joiner: their photo, role and three fun facts.',
    build: buildWelcome,
  },
  {
    id: 'webinar',
    category: 'agenda',
    label: 'Webinar',
    description: 'A talk title, when and where, the host and a Save your seat button',
    whenToUse:
      'Invites people to a talk or webinar: the title, when, the host and how to save a seat.',
    build: buildWebinar,
  },
];
