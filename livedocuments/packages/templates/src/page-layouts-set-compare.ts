// More Compare layouts (docs/specs/007-editor/pages-mode.md "Layouts"), each filed by its job:
// pure builders on the shared kit (page-layout-kit.ts), laid out in proportions of the page's
// content box so each fits every size and orientation, in the tab's theme. The builders live in
// page-layouts-set-compare-2.ts to -5.ts, two each; this file names and lists them.
import type { PageLayout } from './page-layouts';
import { buildSpectrum } from './page-layouts-set-compare-3';
import { buildEffortImpact } from './page-layouts-set-compare-4';
import { buildVenn } from './page-layouts-set-compare-5';

export type CompareSetLayoutId = 'effort-impact' | 'spectrum' | 'venn';

export const COMPARE_SET_LAYOUTS: readonly PageLayout[] = [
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
];
