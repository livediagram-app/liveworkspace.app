'use client';

// A space's usage against its limits, as its Usage tab draws it (liveworkspace/docs/specs/004-index/one-explorer.md "A
// space's tabs"): whose library counts, then the shared list Settings' Your Usage shows. One card for a team's tab
// (teams/page/TeamUsage.tsx) and My Work's (MyWorkUsage.tsx), each imported only from a lazy chunk, so the list stays
// out of the Explorer's first load.

import type { SubscriptionSummary } from '@liveworkspace/subscription';
import { UsageList } from '@liveworkspace/subscription-ui/usage-list';
import { READABLE } from '../../ui/classes';

export function UsageCard({
  summary,
  line,
  space,
}: {
  summary: SubscriptionSummary;
  /** Whose library counts toward the limits (`usageScopeLine`). */
  line: string;
  /** Whose card it is, for tests and styles: a team's tier, or `personal`. */
  space: string;
}) {
  return (
    <section
      aria-label="Usage"
      data-space-usage={space}
      className={`overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-800 ${READABLE}`}
    >
      <p className="m-0 border-b border-slate-100 px-4 py-3 text-[13px] leading-normal text-slate-600 dark:border-slate-700/70 dark:text-slate-300">
        {line}
      </p>
      <UsageList summary={summary} />
    </section>
  );
}
