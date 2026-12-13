// The Explainers layouts (docs/specs/007-editor/pages-mode.md "Layouts"), each
// filed by its job: pages that teach or explain one thing. Pure builders on the shared kit
// (page-layout-kit.ts), laid out in proportions of the page's content box so each fits every size
// and orientation, in the tab's theme. The builder lives in the diagrams file. (The Content explainers moved to
// page-layouts-set-content*.ts, Work Tracker 1741; Anatomy and Formula Explained left in Work Tracker 1747.)
import type { PageLayout } from './page-layouts';
import { buildHowItWorks } from './page-layouts-set-explainers-diagrams';

export type ExplainersSetLayoutId = 'explain-how-it-works';

export const EXPLAINERS_SET_LAYOUTS: readonly PageLayout[] = [
  {
    id: 'explain-how-it-works',
    category: 'steps',
    label: 'How It Works',
    description: 'An image with numbered hotspots, a key to each step and the figure that sells it',
    whenToUse:
      'A picture with numbered hotspots and a key; use to explain how a product or system works.',
    build: buildHowItWorks,
  },
];
