// More Compare layouts (docs/specs/007-editor/pages-mode.md "Layouts"), each filed by its job:
// pure builders on the shared kit (page-layout-kit.ts), laid out in proportions of the page's
// content box so each fits every size and orientation, in the tab's theme. The builders live in
// page-layouts-set-compare-2.ts to -5.ts, two each; this file names and lists them.
import type { PageLayout } from './page-layouts';
import { buildPricingTiers, buildVersus } from './page-layouts-set-compare-2';
import { buildThreeOptions } from './page-layouts-set-compare-3';
import { buildSwot } from './page-layouts-set-compare-4';
import { buildScorecard } from './page-layouts-set-compare-5';

export type CompareSetLayoutId =
  'versus' | 'pricing-tiers' | 'swot' | 'scorecard' | 'three-options';

export const COMPARE_SET_LAYOUTS: readonly PageLayout[] = [
  {
    id: 'versus',
    category: 'detail',
    label: 'Versus',
    description: 'Two contenders face to face, a VS badge and four stats scored side by side',
    whenToUse: 'Two contenders face to face with four stats scored side by side.',
    build: buildVersus,
  },
  {
    id: 'pricing-tiers',
    category: 'detail',
    label: 'Pricing Tiers',
    description:
      'Three plan cards, each a price, four features and a button, the middle one badged',
    whenToUse: 'Three plans with prices, features and a button, the middle one recommended.',
    build: buildPricingTiers,
  },
  {
    id: 'swot',
    category: 'detail',
    label: 'SWOT',
    description: 'Strengths, weaknesses, opportunities and threats in a two by two grid',
    whenToUse: 'Strengths, weaknesses, opportunities and threats in a two by two.',
    build: buildSwot,
  },
  {
    id: 'scorecard',
    category: 'detail',
    label: 'Scorecard',
    description: 'Three options, each an overall score in a ring and star ratings on four criteria',
    whenToUse: 'Three options scored overall and on four criteria; use to justify a choice.',
    build: buildScorecard,
  },
  {
    id: 'three-options',
    category: 'detail',
    label: 'Three Options',
    description:
      'Three options side by side, each an image, its cost, two points for and one against',
    whenToUse: 'Three options side by side with cost, points for and against.',
    build: buildThreeOptions,
  },
];
