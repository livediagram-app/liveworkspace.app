// More Posters layouts (docs/specs/007-editor/pages-mode.md "Layouts"), each filed by its job:
// pure builders on the shared kit (page-layout-kit.ts), laid out in proportions of the page's
// content box so each fits every size and orientation, in the tab's theme.
import type { PageLayout } from './page-layouts';
import { buildComingSoon } from './page-layouts-set-posters-2';
import { buildTravel } from './page-layouts-set-posters-4';

export type PostersSetLayoutId = 'coming-soon' | 'travel-poster';

export const POSTERS_SET_LAYOUTS: readonly PageLayout[] = [
  {
    id: 'coming-soon',
    category: 'media',
    label: 'Coming Soon',
    description: 'A teaser: a key image, the title, a tagline, the date set large and the credits',
    whenToUse: 'A teaser for something not out yet: a key image, the title and the date it lands.',
    build: buildComingSoon,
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
];
