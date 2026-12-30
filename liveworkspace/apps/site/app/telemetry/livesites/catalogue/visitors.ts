// Who arrives: visitors, accounts, page views, the sign-in prompts and the first-visit welcome and the tours (docs/specs/017-telemetry/telemetry.md).
// Part of the metric catalogue: import from ../metric-catalogue.

import { pageViewApp, type PageViewApp } from '@livesites/api-schema';
import type { Metric, MetricStack } from '../../_shared/metric-series';
import { ACTION_SIGN_IN_NUDGE, NEW_VERSION_OFFERED } from './features';
import { chart } from '../../_shared/catalogue-helpers';

export const NEW_VISITORS: Metric = {
  category: 'Participant',
  action: 'Created',
  type: null,
  title: 'New Visitors',
};

export const RETURNING_VISITORS: Metric = {
  category: 'Participant',
  action: 'Returned',
  allTypes: true,
  title: 'Returning Visitors',
  blurb:
    'Browsers that came back on a later day than their first visit, counted once per day. Sum of guests and signed-in users.',
};

export const SIGN_UPS: Metric = {
  category: 'Session',
  action: 'SignedUp',
  type: null,
  title: 'Sign-Ups',
};

export const SIGN_INS: Metric = {
  category: 'Session',
  action: 'SignedIn',
  type: null,
  title: 'Sign-Ins',
};

export const SIGN_OUTS: Metric = {
  rising: 'neutral',
  category: 'Session',
  action: 'SignedOut',
  type: null,
  title: 'Sign-Outs',
};

export const ACCOUNTS_DELETED: Metric = {
  rising: 'bad',
  category: 'Session',
  action: 'Deleted',
  type: 'Account',
  title: 'Accounts Deleted',
  blurb: 'Signed-in users who deleted their account and all of its data.',
};

// Stacks shared by more than one tab, defined once like the charts above.
export const ACCOUNT_ACTIVITY: MetricStack = {
  rising: 'neutral',
  stack: true,
  title: 'Account Activity',
  blurb:
    'Accounts made, signed into, signed out of, and deleted. Only fires where sign-in is configured.',
  members: [SIGN_UPS, SIGN_INS, SIGN_OUTS, ACCOUNTS_DELETED],
  headline: SIGN_UPS,
};

// Page views by the app that serves them (docs/specs/017-telemetry/page-view-telemetry.md). Each app's card sums the
// `Page·View·<path>` rows whose path that app serves.
const pagesOf = (app: PageViewApp, blurb: string): Metric => ({
  category: 'Page',
  action: 'View',
  typeIn: (type) => type !== null && pageViewApp(type) === app,
  title: app,
  blurb,
});

export const MARKETING_PAGES = pagesOf(
  'Marketing',
  'The landing page, features, alternatives, FAQ and legal pages.',
);

export const LIVE_PAGES = pagesOf(
  'Live',
  'The Explorer, the New Site wizard, sign-in, and every site.',
);

export const HELP_PAGES = pagesOf(
  'Help',
  'The help centre: its home, categories and every article.',
);

export const DASHBOARD_PAGES = pagesOf('Dashboard', 'This public telemetry dashboard.');

// The returning-visitor split by sign-in state (All Visitors below):
// Returning Visitors sums both.
export const RETURNING_GUESTS: Metric = {
  category: 'Participant',
  action: 'Returned',
  type: 'Anonymous',
  title: 'Returning Guests',
  blurb: 'Returning visitors who are not signed in.',
};

export const RETURNING_SIGNED_IN: Metric = {
  category: 'Participant',
  action: 'Returned',
  type: 'Authenticated',
  title: 'Returning Signed-In',
  blurb: 'Returning visitors who are signed in with an account.',
};

// The first visit: the editor's welcome dialog.
export const WELCOME_DIALOG_CLOSED = chart(
  'UI',
  'Closed',
  'Welcome Dialog Closed',
  'The editor\u2019s first-visit welcome closed by confirming a display name.',
  { types: ['Welcome'] },
);

// Show Me (docs/specs/007-editor/show-me.md): the on-demand tour of one surface. Never offered, so it starts only when
// its button is pressed. The Share dialog's is the one livesites has.
export const SHOW_ME_TOURS_STARTED = chart(
  'UI',
  'Started',
  'Show Me Tours Started',
  'Show Me pressed in the Share dialog.',
  { types: ['ShareTour'] },
);

export const SHOW_ME_TOURS_COMPLETED = chart(
  'UI',
  'Ended',
  'Show Me Tours Completed',
  'A Show Me tour run to its end.',
  { types: ['ShareTourCompleted'] },
);

export const SHOW_ME_TOURS_SKIPPED = chart(
  'UI',
  'Ended',
  'Show Me Tours Skipped',
  'A Show Me tour closed before its end.',
  { types: ['ShareTourSkipped'], rising: 'neutral' },
);

export const SHOW_ME_TOURS: MetricStack = {
  stack: true,
  title: 'Show Me Tours',
  blurb: 'Show Me in the Share dialog: started, finished or skipped.',
  members: [SHOW_ME_TOURS_STARTED, SHOW_ME_TOURS_COMPLETED, SHOW_ME_TOURS_SKIPPED],
  headline: SHOW_ME_TOURS_STARTED,
};

// Every guided tour in one Dashboard stack, one line per tour started (docs/specs/017-telemetry/telemetry.md); each
// tour's own funnel is on the Tours & Prompts tab, which this links to.
export const ONBOARDING_TOURS: MetricStack = {
  stack: true,
  title: 'Onboarding Tours',
  blurb:
    'Every guided tour started, one line per tour. How far people get through each one is on the Tours & Prompts tab.',
  members: [SHOW_ME_TOURS_STARTED],
  seeAlso: { tab: 'tours', label: 'See Each Tour on the Tours & Prompts Tab' },
};

// The new version prompt (docs/specs/016-platform/new-version-prompt.md): offered, then reloaded.
export const NEW_VERSION_RELOADED = chart(
  'UI',
  'Used',
  'New Version Reloaded',
  'Reload, pressed on the new version prompt.',
  { types: ['NewVersionPrompt'] },
);

export const NEW_VERSION_PROMPT: MetricStack = {
  stack: true,
  title: 'New Version Prompt',
  blurb:
    'Editors left open across a deploy that changed the site format: offered a reload, then reloaded.',
  members: [NEW_VERSION_OFFERED, NEW_VERSION_RELOADED],
  headline: NEW_VERSION_RELOADED,
};

// Sign-in prompts, by where each one happens (docs/specs/014-identity/sign-in-encouragement.md): the editor's
// sign-in toast (its events keep the banner's `SignInBannerEditor` type, so the series carries on) and the Assign
// Action dialog's nudge. The Explorer's banner and the banners' Learn More went in November 2026
// (retired-events.ts).
export const SIGN_IN_TOAST_SIGN_INS = chart(
  'UI',
  'Selected',
  'Sign-In Toast: Sign In',
  'The editor\u2019s sign-in toast: Sign In pressed.',
  { types: ['SignInBannerEditor'] },
);

export const SIGN_IN_TOAST_DISMISSED = chart(
  'UI',
  'Closed',
  'Sign-In Toast: Dismissed',
  'The editor\u2019s sign-in toast closed, which keeps it away in this browser.',
  { types: ['SignInBannerEditor'], rising: 'neutral' },
);

export const SIGN_IN_PROMPTS: MetricStack = {
  stack: true,
  title: 'Sign-In Prompts',
  blurb:
    'The nudges to make an account, by where they appear: the editor\u2019s sign-in toast and the Assign Action dialog.',
  members: [SIGN_IN_TOAST_SIGN_INS, SIGN_IN_TOAST_DISMISSED, ACTION_SIGN_IN_NUDGE],
  // Sign-ins started from the toast: the prompts that worked.
  headline: SIGN_IN_TOAST_SIGN_INS,
};

// Visitors and page views, for the Dashboard.
export const ALL_VISITORS: MetricStack = {
  stack: true,
  title: 'All Visitors',
  blurb:
    'Browser-days: a first visit, or a browser back on a later day, each counted once per day. Over a week someone back on five days counts five times, so this is visits, not people. Returners split by sign-in.',
  members: [NEW_VISITORS, RETURNING_VISITORS, RETURNING_GUESTS, RETURNING_SIGNED_IN],
  // The split is part of Returning Visitors, so it stays out of the total.
  headline: [NEW_VISITORS, RETURNING_VISITORS],
};

export const PAGE_VIEWS_BY_APP: MetricStack = {
  stack: true,
  title: 'Page Views by App',
  blurb:
    'Every page viewed across the site, by full load or in-app navigation, split by the app that serves it.',
  members: [MARKETING_PAGES, LIVE_PAGES, HELP_PAGES, DASHBOARD_PAGES],
  seeAlso: { tab: 'pages', label: 'See Every Page on the Pages Tab' },
};

// The landing funnel (docs/specs/019-marketing/landing-funnel.md): arrivals at /new from a public page's call
// to action, and the sites those visits created. The Pages tab splits them
// by page and button against the page views before them.
export const CTA_ARRIVALS = chart(
  'Cta',
  'Opened',
  'CTA Arrivals',
  'Somebody followed a call to action on a public page (the landing page, a feature or comparison page, the help centre) and reached the New Site page.',
);

export const CTA_SITES = chart(
  'Cta',
  'Created',
  'Sites from CTAs',
  'Of those arrivals, the visits that went on to create a site. Counted once per arrival.',
);

export const CALLS_TO_ACTION: MetricStack = {
  stack: true,
  title: 'Calls to Action',
  blurb:
    'How the public pages turn visitors into sites: arrivals from a call to action, and the sites they created.',
  members: [CTA_ARRIVALS, CTA_SITES],
  headline: CTA_SITES,
  seeAlso: { tab: 'pages', label: 'See the Landing Funnel on the Pages Tab' },
};
