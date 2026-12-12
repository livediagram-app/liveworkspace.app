// More People layouts (docs/specs/007-editor/pages-mode.md "Layouts"), each filed by its job:
// pure builders on the shared kit (page-layout-kit.ts), laid out in proportions of the page's
// content box so each fits every size and orientation, in the tab's theme. The builders live in
// page-layouts-set-people-2.ts and -3.ts, their shared parts in -parts.ts.
import type { PageLayout } from './page-layouts';
import {
  buildOrgChart,
  buildSpeakers,
  buildSpotlight,
  buildTestimonials,
} from './page-layouts-set-people-2';
import {
  buildIdeaBoard,
  buildPersona,
  buildShoutOuts,
  buildValues,
} from './page-layouts-set-people-3';

export type PeopleSetLayoutId =
  | 'org-chart'
  | 'testimonials'
  | 'meet-the-speakers'
  | 'employee-spotlight'
  | 'values'
  | 'idea-board'
  | 'persona'
  | 'shout-outs';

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
    id: 'testimonials',
    category: 'highlights',
    label: 'Testimonials',
    description: 'Three customer quotes, each with a star rating, a photo and a name',
    whenToUse: 'Three customers in their own words with ratings; use as social proof.',
    build: buildTestimonials,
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
    id: 'employee-spotlight',
    category: 'highlights',
    label: 'Spotlight',
    description: 'One colleague: a photo, quick facts and three interview answers',
    whenToUse: 'Profiles one colleague in depth: quick facts and three interview answers.',
    build: buildSpotlight,
  },
  {
    id: 'values',
    category: 'content',
    label: 'Our Values',
    description: 'Six values, each an icon, a name and a line on what it means',
    whenToUse: 'Six values or principles, each with a line on what it means in practice.',
    build: buildValues,
  },
  {
    id: 'idea-board',
    category: 'content',
    label: 'Idea Board',
    description: 'A question, six ideas on sticky notes with their votes, and the next step',
    whenToUse:
      'The ideas a group came up with, with their votes and the next step; use after a brainstorm.',
    build: buildIdeaBoard,
  },
  {
    id: 'persona',
    category: 'detail',
    label: 'Persona',
    description: 'A user persona: who they are, a quote, goals, frustrations and traits',
    whenToUse: 'A user persona: who they are, a quote, goals, frustrations and traits.',
    build: buildPersona,
  },
  {
    id: 'shout-outs',
    category: 'highlights',
    label: 'Shout-outs',
    description: 'A colleague of the month and three thank-you notes',
    whenToUse: 'Thanks to a colleague of the month and three others; use for recognition.',
    build: buildShoutOuts,
  },
];
