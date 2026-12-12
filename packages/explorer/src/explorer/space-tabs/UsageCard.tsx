'use client';

// A space's usage against its limits, as its Usage tab draws it (liveworkspace/docs/specs/004-index/one-explorer.md "A
// space's tabs"): whose library counts, then the shared list Settings' Your Usage shows. One card for a team's tab
// (teams/page/TeamUsage.tsx) and My Work's (MyWorkUsage.tsx), each imported only from a lazy chunk, so the list stays
// out of the Explorer's first load.

import { TIER_NAMES, type SubscriptionSummary } from '@liveworkspace/subscription';
import { ProBadge, useUpgrade } from '@liveworkspace/subscription-ui';
import { UsageList } from '@liveworkspace/subscription-ui/usage-list';

export function UsageCard({
  summary,
  line,
  space,
  upgrade = null,
}: {
  /** On Free, what the reader may do about it: upgrade (My Work, a team's admin), ask an admin, or nothing. */
  upgrade?: 'upgrade' | 'ask' | null;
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
      // The pane's width, like every other tab (owner, 2026-12-12: no gap on the right).
      className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-800"
    >
      <PlanBand summary={summary} upgrade={upgrade} />
      <p className="m-0 border-b border-slate-100 px-4 py-3 text-[13px] leading-normal text-slate-600 dark:border-slate-700/70 dark:text-slate-300">
        {line}
      </p>
      <UsageList summary={summary} />
    </section>
  );
}

/** The plan the space is on, first: "Free Plan" with what to do about it, or the paid tier's name and badge. */
function PlanBand({
  summary,
  upgrade,
}: {
  summary: SubscriptionSummary;
  upgrade: 'upgrade' | 'ask' | null;
}) {
  const host = useUpgrade();
  const free = summary.tier === 'free';
  const paidName = summary.tier === 'team' ? TIER_NAMES.team : TIER_NAMES.pro;
  return (
    <div
      data-space-usage-plan={summary.tier}
      className={`relative isolate flex flex-wrap items-center gap-x-4 gap-y-3 overflow-hidden border-b px-4 py-4 ${free ? 'border-slate-100 bg-gradient-to-r from-slate-50 via-white to-brand-50/70 dark:border-slate-700/70 dark:from-slate-800 dark:via-slate-800 dark:to-brand-500/10' : 'border-brand-200/60 bg-gradient-to-r from-brand-50 to-indigo-50 dark:border-brand-400/20 dark:from-brand-500/15 dark:to-indigo-500/10'}`}
    >
      <div className="flex min-w-0 flex-1 basis-64 items-center gap-3">
        <ProBadge form={free ? 'outline' : 'solid'} size="md" decorative />
        <div className="flex min-w-0 flex-col">
          <span className="text-[15px] font-semibold leading-5 text-slate-900 dark:text-slate-100">
            {free ? `You’re on the ${TIER_NAMES.free} Plan` : `You’re on ${paidName}`}
          </span>
          <span className="text-[12.5px] leading-[18px] text-slate-500 dark:text-slate-400">
            {free
              ? `${summary.owner.startsWith('t:') ? TIER_NAMES.team : TIER_NAMES.pro} raises every limit below.`
              : 'Every limit below is the paid one.'}
          </span>
        </div>
      </div>
      {free && upgrade ? (
        <button
          type="button"
          onClick={() =>
            upgrade === 'ask'
              ? host.openAskAdmin({ owner: summary.owner })
              : host.openUpgrade({ owner: summary.owner })
          }
          className={`inline-flex h-9 shrink-0 cursor-pointer items-center rounded-lg px-4 text-[13px] font-semibold shadow-sm transition duration-micro motion-safe:active:scale-[0.98] max-sm:w-full max-sm:justify-center ${upgrade === 'ask' ? 'border border-slate-200 bg-white text-slate-800 hover:bg-slate-50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700' : 'bg-brand-600 text-white hover:bg-brand-700 dark:bg-brand-500 dark:hover:bg-brand-600'}`}
        >
          {upgrade === 'ask'
            ? 'Ask an Admin'
            : summary.owner.startsWith('t:')
              ? 'Upgrade Team'
              : 'Upgrade to Pro'}
        </button>
      ) : null}
    </div>
  );
}
