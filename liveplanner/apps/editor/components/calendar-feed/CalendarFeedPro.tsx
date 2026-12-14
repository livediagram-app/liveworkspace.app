'use client';

// Subscribe to Calendar on a tier without calendar feeds, with Pro on (docs/specs/026-plan/calendar-feed.md "Tiers",
// "What the dialog shows"): the outline Pro badge, what it means for this feed (none can be made, or the one there is
// paused), and the right offer for whoever is looking: Upgrade to Pro (Upgrade Team) for the owner or a team's admin,
// Ask an Admin for a team's other members, nothing for anyone else. A plain card, as Publish Roadmap's limit: a
// choice to make, not a warning.

import { ASK_ADMIN_SENTENCE, ProBadge } from '@liveworkspace/subscription-ui';
import type { PlanTier } from '@/components/tier/plan-tier';
import { TierOfferButton } from '@/components/tier/TierParts';
import { calendarFeedProWords } from './calendar-feed-pro';

export function CalendarFeedPro({
  tier,
  paused,
  myWork,
}: {
  tier: PlanTier;
  // A feed exists: its link answers an empty calendar until the owner has Pro again.
  paused: boolean;
  myWork: boolean;
}) {
  const words = calendarFeedProWords(paused, tier.voice, myWork);
  const more = words.offer || (tier.action === 'ask_admin' ? ASK_ADMIN_SENTENCE : '');
  return (
    <section
      role="status"
      data-calendar-feed-pro={paused ? 'paused' : 'off'}
      className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-700 dark:bg-slate-900"
    >
      <div className="flex items-start gap-2.5">
        <ProBadge form="outline" size="sm" tooltip={false} className="mt-px" />
        <p className="text-[13px] leading-normal text-pretty text-slate-700 dark:text-slate-200">
          {words.sentence}
          {more ? ` ${more}` : ''}
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-2 empty:hidden">
        <TierOfferButton tier={tier} limitKey="calendarFeeds" size="sm" />
      </div>
    </section>
  );
}
