import type { HelpHomeLayout, HomeSection } from '@liveworkspace/help-site/lib/home';

// livepeople's help home (liveworkspace/docs/specs/017-help/help-centre.md "Home layout rules"): which categories each
// section shows, in order, and the popular topics under the search. The shared suite (help-site.test.ts) holds it to
// the catalogue: every category in exactly one section, every popular topic and step a real article.

/** The category sections between the hero and the closing band, top to bottom. A person's file leads. */
const sections: HomeSection[] = [
  {
    id: 'editor-guides',
    eyebrow: 'Editor Guides',
    heading: 'Everything in a person’s file',
    lede: 'Guides to the Timeline, catchups, actions and reviews, then the parts every liveworkspace app shares.',
    categories: [
      'people',
      'catchups',
      'reviews',
      'collaboration',
      'explorer',
      'tools',
      'search-panel',
      'user-interface',
    ],
  },
  {
    id: 'account',
    eyebrow: 'Your Account',
    heading: 'Your account and your data',
    lede: 'How records about people are kept private, where your work lives, and the promises that cover it.',
    categories: ['privacy-and-security', 'account-and-data', 'supported-devices', 'policies'],
  },
];

/** Start Here: the walkthrough's category, its steps by path, and the two cards beside it. */
const startHere = {
  walkthrough: 'getting-started',
  steps: [
    'getting-started/add-your-first-person',
    'catchups/log-a-catchup',
    'catchups/next-catchup',
    'reviews/start-a-review',
  ],
  beside: ['about', 'developers'],
} as const;

/** The closing band: the category beside the Contact route. */
const stillStuck = { category: 'troubleshooting', contact: 'contact' } as const;

/** The chips under the hero's search: the articles most readers come for, by `categorySlug/slug`. */
const popular: HelpHomeLayout['popular'] = [
  { label: 'Add Your First Person', path: 'getting-started/add-your-first-person' },
  { label: 'Log a Catchup', path: 'catchups/log-a-catchup' },
  { label: 'Actions', path: 'catchups/person-actions' },
  { label: 'Start a Review', path: 'reviews/start-a-review' },
  { label: 'Who Sees What', path: 'privacy-and-security/records-about-people' },
  { label: 'Summary Email', path: 'catchups/summary-email' },
];

export const HOME: HelpHomeLayout = { sections, startHere, stillStuck, popular };
