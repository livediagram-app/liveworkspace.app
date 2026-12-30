'use client';

import { useId, useState } from 'react';
import type { OwnerScope } from '@liveworkspace/subscription';
import { spacesOf, useSubscription, type Space } from '@liveworkspace/subscription-ui';
import { UsageList, usageScopeLine } from '@liveworkspace/subscription-ui/usage-list';
import { Select } from '@liveworkspace/ui';
import { SETTINGS_CARD_SLOT } from '../../SettingsGroup';
import { CellFallback, CellSkeleton } from './states';

/**
 * Your Usage (subscription.md "Settings, Subscription"): the shared usage list (UsageList) over the person's own
 * spaces, each group in the Settings card's slot. In more than one space, Show Usage For picks whose: My Work (the
 * first, and where it opens) or another, whose usage everyone in it may see.
 */
export function SubscriptionUsageCell() {
  const load = useSubscription();
  const [picked, setPicked] = useState<OwnerScope | null>(null);
  if (load.status !== 'ready')
    return <CellFallback load={load} skeleton={<CellSkeleton rows={5} />} />;
  const spaces = spacesOf(load.me);
  // A space the person has since left reads as My Work again.
  const space = spaces.find((candidate) => candidate.owner === picked) ?? spaces[0]!;
  return (
    <UsageList
      summary={space.summary}
      sectionClassName={SETTINGS_CARD_SLOT}
      before={
        spaces.length > 1 ? <UsageFor spaces={spaces} space={space} onChange={setPicked} /> : null
      }
    />
  );
}

function UsageFor({
  spaces,
  space,
  onChange,
}: {
  spaces: readonly Space[];
  space: Space;
  onChange: (owner: OwnerScope) => void;
}) {
  const fieldId = useId();
  const lineId = useId();
  return (
    <div
      data-usage-for={space.teamId ?? 'mine'}
      className={`flex flex-col gap-1.5 px-4 py-3 ${SETTINGS_CARD_SLOT}`}
    >
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
        <label
          htmlFor={fieldId}
          className="shrink-0 text-[13px] font-medium text-slate-700 dark:text-slate-200"
        >
          Show Usage For
        </label>
        <Select
          id={fieldId}
          value={space.owner}
          aria-describedby={lineId}
          onChange={(event) => onChange(event.target.value as OwnerScope)}
          className="min-w-0 flex-[1_1_12rem] sm:max-w-72"
        >
          {spaces.map((candidate) => (
            <option key={candidate.owner} value={candidate.owner}>
              {candidate.name}
            </option>
          ))}
        </Select>
      </div>
      <p
        id={lineId}
        aria-live="polite"
        className="m-0 text-xs leading-normal text-slate-500 dark:text-slate-400"
      >
        {usageScopeLine(space.summary, `${space.name}’s`)}
      </p>
    </div>
  );
}
