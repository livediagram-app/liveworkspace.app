// The Explainers layouts (docs/specs/007-editor/pages-mode.md "Layouts"), each
// filed by its job: pages that teach or explain one thing. Pure builders on the shared kit
// (page-layout-kit.ts), laid out in proportions of the page's content box so each fits every size
// and orientation, in the tab's theme. The builders live in two files: diagrams and
// lessons. (The Content explainers moved to page-layouts-set-content*.ts, Work Tracker 1741.)
import type { PageLayout } from './page-layouts';
import { buildAnatomy } from './page-layouts-set-explainers-diagrams';
import { buildFormula } from './page-layouts-set-explainers-lessons';

export type ExplainersSetLayoutId = 'explain-anatomy' | 'explain-formula';

export const EXPLAINERS_SET_LAYOUTS: readonly PageLayout[] = [
  {
    id: 'explain-anatomy',
    category: 'design',
    label: 'Anatomy',
    description: 'An image down the middle, six parts named either side on leader lines',
    whenToUse: 'A picture with six parts named on leader lines; use to label the parts of a thing.',
    build: buildAnatomy,
  },
  {
    id: 'explain-formula',
    category: 'design',
    label: 'Formula Explained',
    description: 'A rule set large, each term led to its meaning, and a worked example',
    whenToUse: 'A formula set large, each term explained, and a worked example.',
    build: buildFormula,
  },
];
