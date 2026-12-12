// More Compare layouts (docs/specs/007-editor/pages-mode.md "Layouts"), each filed by its job:
// pure builders on the shared kit (page-layout-kit.ts), laid out in proportions of the page's
// content box so each fits every size and orientation, in the tab's theme. The builders live in
// page-layouts-set-compare-2.ts to -5.ts, two each; this file names and lists them.
import type { PageLayout } from './page-layouts';
import { buildPricingTiers, buildVersus } from './page-layouts-set-compare-2';
import { buildSpectrum, buildThreeOptions } from './page-layouts-set-compare-3';
import { buildEffortImpact, buildSwot } from './page-layouts-set-compare-4';
import { buildScorecard, buildVenn } from './page-layouts-set-compare-5';

export type CompareSetLayoutId =
  | 'versus'
  | 'pricing-tiers'
  | 'swot'
  | 'effort-impact'
  | 'scorecard'
  | 'spectrum'
  | 'venn'
  | 'three-options';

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
    id: 'effort-impact',
    category: 'design',
    label: 'Effort vs Impact',
    description:
      'Seven numbered ideas plotted on a two by two of effort against impact, with a key',
    whenToUse: 'Ideas plotted on a two by two of effort against impact; use to prioritise.',
    build: buildEffortImpact,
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
    id: 'spectrum',
    category: 'design',
    label: 'Spectrum',
    description: 'Five options placed along a scale from simple to powerful, one picked',
    whenToUse: 'Five options along a scale from one extreme to another, one picked.',
    build: buildSpectrum,
  },
  {
    id: 'venn',
    category: 'design',
    label: 'Venn',
    description: 'Two overlapping circles: what sets each apart, and what they share',
    whenToUse: 'Two overlapping circles: what each has alone and what they share.',
    build: buildVenn,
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
