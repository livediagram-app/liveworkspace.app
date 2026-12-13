// More People layouts (docs/specs/007-editor/pages-mode.md "Layouts"), each filed by its job:
// pure builders on the shared kit (page-layout-kit.ts), laid out in proportions of the page's
// content box so each fits every size and orientation, in the tab's theme. The builders live in
// page-layouts-set-people-2.ts and -3.ts, their shared parts in -parts.ts.
import type { PageLayout } from './page-layouts';
import { buildOrgChart, buildSpeakers } from './page-layouts-set-people-2';
import { buildPersona } from './page-layouts-set-people-3';

export type PeopleSetLayoutId = 'org-chart' | 'meet-the-speakers' | 'persona';

export const PEOPLE_SET_LAYOUTS: readonly PageLayout[] = [
  {
    id: 'org-chart',
    category: 'design',
    label: 'Org Chart',
    description: 'A lead, three crew leads under them and who is in each crew',
    whenToUse: 'Who leads whom: a lead, three team leads and their teams.',
    build: buildOrgChart,
  },
  {
    id: 'meet-the-speakers',
    category: 'closing',
    label: 'Meet the Speakers',
    description: 'Four speakers, each a photo, a time, a name and their talk',
    whenToUse: 'The speakers at an event: photo, time, name and talk each.',
    build: buildSpeakers,
  },
  {
    id: 'persona',
    category: 'detail',
    label: 'Persona',
    description: 'A user persona: who they are, a quote, goals, frustrations and traits',
    whenToUse: 'A user persona: who they are, a quote, goals, frustrations and traits.',
    build: buildPersona,
  },
];
