// The Closing infographic layouts (Work Tracker 1749; docs/specs/007-editor/pages-mode.md "Closing infographics"): the
// set's ids and catalogue entries, each with the whenToUse an assistant reads. The builders live in
// page-layouts-set-closing-2.ts to -4.ts.
import { kit } from './page-layout-kit';
import type { PageLayout } from './page-layouts';
import { nextStepsPage, summaryPage } from './page-layouts-set-closing-2';
import { callToActionPage, thankYouPage } from './page-layouts-set-closing-3';
import { contactPage, resourcesPage, teamPage } from './page-layouts-set-closing-4';

export type ClosingSetLayoutId =
  'in-summary' | 'next-steps' | 'call-to-action' | 'thank-you' | 'contact' | 'resources' | 'team';

export const CLOSING_SET_LAYOUTS: readonly PageLayout[] = [
  {
    id: 'in-summary',
    category: 'closing',
    label: 'In Summary',
    description: 'The bottom line set large under an accent pill, then three numbered takeaways',
    whenToUse:
      'A report or guide summed up. Not one fact (Key Takeaway). Fill bottom line, lead, 3 takeaways, foot.',
    build: (b) => summaryPage(kit(b)),
  },
  {
    id: 'next-steps',
    category: 'closing',
    label: 'Next Steps',
    description: 'Four actions, each its date in a pill, its owner beside it, the first date solid',
    whenToUse:
      'Actions with owners and dates. Not a timeline (Time). Fill title, 4 dates, actions, owners.',
    build: (b) => nextStepsPage(kit(b)),
  },
  {
    id: 'call-to-action',
    category: 'closing',
    label: 'Call to Action',
    description:
      'The ask set huge, a solid button naming where to act, and how it works in three steps',
    whenToUse:
      'One action to take now. Not an event (Media). Fill the ask, lead, button link, deadline, 3 steps.',
    build: (b) => callToActionPage(kit(b)),
  },
  {
    id: 'thank-you',
    category: 'closing',
    label: 'Thank You',
    description: 'Thank you set huge, three figures it made possible, six names and who signs it',
    whenToUse:
      'Thanks after an appeal. Not one person (Spotlight). Fill who it thanks, 3 figures, 6 names, sender.',
    build: (b) => thankYouPage(kit(b)),
  },
  {
    id: 'contact',
    category: 'closing',
    label: 'Get in Touch',
    description: 'The main way to reach you on a solid card, four more ways and the urgent line',
    whenToUse:
      'How to reach you. Not the people to ask (Team). Fill title, main number and hours, 4 ways, urgent line.',
    build: (b) => contactPage(kit(b)),
  },
  {
    id: 'resources',
    category: 'closing',
    label: 'Resources',
    description:
      'One resource to start with on a panel, then four more, each a kind, a title and a link',
    whenToUse:
      'Where to go next after a course. Not one link to act on (Call to Action). Fill title, 5 resources, links.',
    build: (b) => resourcesPage(kit(b)),
  },
  {
    id: 'team',
    category: 'closing',
    label: 'Team',
    description: 'Six people, each a round photo, a name, a role and what to ask them about',
    whenToUse:
      'Who to ask about what. Not one person (Spotlight, Persona). Fill title, 6 names, roles, what to ask each.',
    build: (b) => teamPage(kit(b)),
  },
];
