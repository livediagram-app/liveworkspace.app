// More Posters layouts (docs/specs/007-editor/pages-mode.md "Layouts"), each filed by its job:
// pure builders on the shared kit (page-layout-kit.ts), laid out in proportions of the page's
// content box so each fits every size and orientation, in the tab's theme.
import type { PageLayout } from './page-layouts';
import { buildComingSoon, buildExhibition, buildGigPoster } from './page-layouts-set-posters-2';
import { buildHiring, buildResearch } from './page-layouts-set-posters-3';
import { buildTravel, buildWorkshop } from './page-layouts-set-posters-4';
import { buildBigSale, buildMotivational, buildNotice } from './page-layouts-set-posters-5';

export type PostersSetLayoutId =
  | 'gig-poster'
  | 'coming-soon'
  | 'exhibition'
  | 'travel-poster'
  | 'workshop'
  | 'research-poster'
  | 'hiring'
  | 'big-sale'
  | 'notice'
  | 'motivational';

export const POSTERS_SET_LAYOUTS: readonly PageLayout[] = [
  {
    id: 'gig-poster',
    category: 'media',
    label: 'Gig Poster',
    description: 'A band name set huge, the support, a photo, date, doors and price, and tickets',
    whenToUse:
      'A concert or club night poster: the act set huge, a photo, the date, doors and price.',
    build: buildGigPoster,
  },
  {
    id: 'research-poster',
    category: 'detail',
    label: 'Research Poster',
    description:
      'A conference poster: title and authors, sections, a results chart and the key finding',
    whenToUse: 'A conference research poster: sections, a results chart and the key finding.',
    build: buildResearch,
  },
  {
    id: 'coming-soon',
    category: 'media',
    label: 'Coming Soon',
    description: 'A teaser: a key image, the title, a tagline, the date set large and the credits',
    whenToUse: 'A teaser for something not out yet: a key image, the title and the date it lands.',
    build: buildComingSoon,
  },
  {
    id: 'exhibition',
    category: 'media',
    label: 'Exhibition',
    description: 'A Swiss-style title in steps, a captioned artwork and the dates, hours and place',
    whenToUse: 'An art or museum show: a captioned artwork, the dates, hours and place.',
    build: buildExhibition,
  },
  {
    id: 'travel-poster',
    category: 'media',
    label: 'Travel',
    description: 'A destination set huge, a big photo, three facts and the offer',
    whenToUse:
      'Sells a destination or trip: its name set huge, a big photo, three facts and the offer.',
    build: buildTravel,
  },
  {
    id: 'workshop',
    category: 'agenda',
    label: 'Workshop',
    description: 'A class: what you learn, when and how much, and a tear-off strip to take away',
    whenToUse:
      'A class or workshop flyer: what people will learn, when, what it costs and how to book.',
    build: buildWorkshop,
  },
  {
    id: 'hiring',
    category: 'media',
    label: "We're Hiring",
    description: 'A big "We\'re hiring", three open roles, the perks and where to apply',
    whenToUse: 'A job advert: the role, why join and how to apply.',
    build: buildHiring,
  },
  {
    id: 'big-sale',
    category: 'media',
    label: 'Big Sale',
    description: 'Up to 50% off set in a big disc, the dates, the departments and where to shop',
    whenToUse: 'A shop sale: the discount set huge, the dates and where to shop.',
    build: buildBigSale,
  },
  {
    id: 'notice',
    category: 'content',
    label: 'Notice',
    description: 'A workplace sign: a Caution band, a big icon, the rule and what else to do',
    whenToUse:
      'A workplace sign or rule people must follow, with what to do instead; short and direct.',
    build: buildNotice,
  },
  {
    id: 'motivational',
    category: 'highlights',
    label: 'Motivational',
    description: 'A framed, type-only poster: three short lines set huge and who said them',
    whenToUse:
      'A type-only poster of three short lines and who said them; use for a rallying message.',
    build: buildMotivational,
  },
];
