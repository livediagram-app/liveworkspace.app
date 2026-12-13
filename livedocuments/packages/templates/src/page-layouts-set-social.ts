// More Social layouts (docs/specs/007-editor/pages-mode.md "Layouts"), each filed by its job:
// pure builders on the shared kit (page-layout-kit.ts), laid out in proportions of the page's
// content box so each fits every size and orientation, in the tab's theme. Posts for Instagram,
// LinkedIn, X and stories: one clear message each, in big type, built first for Square, Portrait
// post (4:5) and Story (9:16) pages.
import type { PageLayout } from './page-layouts';
import { buildCarouselCover } from './page-layouts-set-social-2';
import { buildBehindTheScenes, buildGiveaway } from './page-layouts-set-social-3';

export type SocialSetLayoutId = 'carousel-cover' | 'behind-the-scenes' | 'giveaway';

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
    id: 'behind-the-scenes',
    category: 'media',
    label: 'Behind the Scenes',
    description: 'A title and a mosaic of three photos, each naming a step',
    whenToUse: 'Shows how something was made in three captioned photos.',
    build: buildBehindTheScenes,
  },
  {
    id: 'giveaway',
    category: 'media',
    label: 'Giveaway',
    description: 'The prize with a WIN star, three steps to enter and the small print',
    whenToUse: 'A competition: the prize, three steps to enter and the small print.',
    build: buildGiveaway,
  },
];
