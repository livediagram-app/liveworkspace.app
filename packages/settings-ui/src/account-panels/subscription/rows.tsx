'use client';

import { lazy, Suspense, type ReactNode } from 'react';
import type { SettingsRow, SettingsSectionNote } from '../../model';

// The Subscription category's rows (liveworkspace/docs/specs/019-subscription/subscription.md "What people see",
// "Settings, Subscription"): your spaces and your usage, each a section with its own card. Their code is
// one chunk, fetched the first time the category is shown, never with the panel: this module is only the two rows
// and their placeholders.
const load = () => import('./SubscriptionPanel');
const SpacesCell = lazy(() => load().then((m) => ({ default: m.SubscriptionSpacesCell })));
const UsageCell = lazy(() => load().then((m) => ({ default: m.SubscriptionUsageCell })));

/** Fetches the category's code ahead of time (a test warming its imports). */
export async function preloadSubscriptionPanel(): Promise<void> {
  await load();
}

const SPACES_SECTION = 'Your Spaces';
const USAGE_SECTION = 'Your Usage';

export const SUBSCRIPTION_SECTION_NOTES: Readonly<Record<string, SettingsSectionNote>> = {
  [SPACES_SECTION]: {
    note: 'Each space is Free or Pro, and pays for its own members. Pro covers everything in it, and everyone.',
  },
  [USAGE_SECTION]: {
    note: 'Everything in a space counts toward that space’s limits, whoever made it.',
  },
};

function Cell({ cell, height, children }: { cell: string; height: string; children: ReactNode }) {
  return (
    <div data-settings-cell={cell}>
      <Suspense
        fallback={
          <div className="px-4 py-4">
            <div
              aria-busy
              className={`animate-pulse rounded-lg bg-slate-100 motion-reduce:animate-none dark:bg-slate-700/60 ${height}`}
            />
          </div>
        }
      >
        {children}
      </Suspense>
    </div>
  );
}

const renderSpaces = () => (
  <Cell cell="subscription-spaces" height="h-36">
    <SpacesCell />
  </Cell>
);
const renderUsage = () => (
  <Cell cell="subscription-usage" height="h-64">
    <UsageCell />
  </Cell>
);

/** The category's two rows. One list for every host, so the rows keep their identity across renders. */
const ROWS: readonly SettingsRow[] = [
  {
    kind: 'custom',
    key: 'subscriptionSpaces',
    label: SPACES_SECTION,
    description: 'Each space’s tier, what it costs, when it renews, and where to manage billing.',
    keywords:
      'pro free tier price billing payment renew cancel upgrade invoice subscribe my work team members seats admin',
    section: SPACES_SECTION,
    render: renderSpaces,
  },
  {
    kind: 'custom',
    key: 'subscriptionUsage',
    label: USAGE_SECTION,
    description: 'What you have used of every limit, and what the space’s tier allows.',
    keywords:
      'usage limits automation runs members ai credits files images storage history walkthroughs call minutes',
    section: USAGE_SECTION,
    render: renderUsage,
  },
];

export function subscriptionRows(): readonly SettingsRow[] {
  return ROWS;
}
