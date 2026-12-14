'use client';

// My Work's Usage tab (liveworkspace/docs/specs/004-index/one-explorer.md "A space's tabs", Work Tracker 1633): the
// person's own usage against their personal limits, the same card as a team's Usage tab. Its own chunk
// (lazy-panes.ts MyWorkUsage), so the usage list stays out of the Explorer's first load.

import { usageScopeLine } from '@liveworkspace/subscription-ui/usage-list';
import { SkeletonRows } from '../EmptyPane';
import { useOwnUsage } from './own-usage';
import { UsageCard } from './UsageCard';

export function MyWorkUsage() {
  const usage = useOwnUsage();
  if (usage === 'loading') return <SkeletonRows count={5} />;
  if (!usage) return null;
  // The personal library's line, so the figures never read as a team's.
  return (
    <UsageCard summary={usage} line={usageScopeLine(null)} space="personal" upgrade="upgrade" />
  );
}
