// The Design infographic layouts (Work Tracker 1747; docs/specs/007-editor/pages-mode.md "Design infographics"): the
// set's ids and catalogue entries, each with the whenToUse an assistant reads. The builders live in
// page-layouts-set-design-2.ts to -4.ts.
import { kit } from './page-layout-kit';
import { matrixPage, sweetSpotPage } from './page-layouts-set-design-2';
import { orgChartPage, spectrumPage } from './page-layouts-set-design-3';
import { hubSpokesPage, pillarsPage, pyramidPage } from './page-layouts-set-design-4';
import type { PageLayout } from './page-layouts';

export type DesignSetLayoutId =
  'effort-impact' | 'venn' | 'spectrum' | 'org-chart' | 'hub-spokes' | 'pillars' | 'pyramid';

export const DESIGN_SET_LAYOUTS: readonly PageLayout[] = [
  {
    id: 'effort-impact',
    category: 'design',
    label: 'Priority Matrix',
    description: 'Ideas in four quadrants by effort and impact, Quick Wins solid in the accent',
    whenToUse:
      'Ideas sorted by effort and impact. Not one measure (Ranking). Fill title, 4 quadrants, 2 ideas each.',
    build: (b) => matrixPage(kit(b)),
  },
  {
    id: 'venn',
    category: 'design',
    label: 'Sweet Spot',
    description:
      'Three overlapping circles, a quality in each, and what has all three where they meet',
    whenToUse:
      'Where three qualities meet. Not two options compared (Versus). Fill title, 3 qualities, lines, spot.',
    build: (b) => sweetSpotPage(kit(b)),
  },
  {
    id: 'spectrum',
    category: 'design',
    label: 'Spectrum',
    description: 'Five stops on a scale between two poles, where we sit in the accent',
    whenToUse:
      'Options on one scale and where we sit. Not scores (Scorecard). Fill title, 2 poles, 5 stops, lines.',
    build: (b) => spectrumPage(kit(b)),
  },
  {
    id: 'org-chart',
    category: 'design',
    label: 'Org Chart',
    description: 'A lead in the accent over three teams, each team’s people under it',
    whenToUse:
      'Who sits under whom. Not faces and roles (Team). Fill title, lead, 3 teams, their people and jobs.',
    build: (b) => orgChartPage(kit(b)),
  },
  {
    id: 'hub-spokes',
    category: 'design',
    label: 'Hub and Spokes',
    description: 'One thing at the centre in the accent, six partners around it on links',
    whenToUse:
      'One thing and what relies on it. Not steps in order (Process). Fill hub, 6 spokes, lines, facts.',
    build: (b) => hubSpokesPage(kit(b)),
  },
  {
    id: 'pillars',
    category: 'design',
    label: 'Pillars',
    description: 'The aim as a roof in the accent, three pillars holding it up, a foundation',
    whenToUse:
      'A strategy: an aim, its pillars, a base. Not a list of ideas (Key Ideas). Fill aim, 3 pillars, base.',
    build: (b) => pillarsPage(kit(b)),
  },
  {
    id: 'pyramid',
    category: 'design',
    label: 'Pyramid',
    description: 'Five levels, each resting on the one below, the peak in the accent, a key beside',
    whenToUse:
      'Levels that rest on the one below. Not a narrowing funnel (Funnel). Fill title, 5 levels, lines.',
    build: (b) => pyramidPage(kit(b)),
  },
];
