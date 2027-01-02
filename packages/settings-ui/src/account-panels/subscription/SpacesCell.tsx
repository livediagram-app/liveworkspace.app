'use client';

import { useState } from 'react';
import type { OwnerScope } from '@liveworkspace/subscription';
import {
  BillingDialog,
  spacesOf,
  useBilling,
  useSubscription,
  useSubscriptionHost,
  useUpgrade,
} from '@liveworkspace/subscription-ui';
import { ErrorNote } from '../error-note';
import { SpaceRow } from './SpaceRow';
import { CellFallback, CellSkeleton } from './states';
import { usePortal } from './usePortal';

/**
 * Your Spaces (subscription.md "Settings, Subscription"): My Work first, then every space the person is in, each with
 * its tier and the one action they may take. One list with one set of rules, as each space pays for its own members.
 */
export function SubscriptionSpacesCell() {
  const load = useSubscription();
  const host = useSubscriptionHost();
  const upgrade = useUpgrade();
  const portal = usePortal();
  const billing = useBilling();
  const [managing, setManaging] = useState<OwnerScope | null>(null);
  if (load.status !== 'ready')
    return <CellFallback load={load} lead skeleton={<CellSkeleton rows={3} />} />;
  const spaces = spacesOf(load.me);
  const managed = spaces.find((space) => space.owner === managing);
  // A refusal under the list says whose it was.
  const refused = spaces.find((space) => space.owner === portal.failed)?.name;

  return (
    <div className="flex flex-col">
      <ul className="flex flex-col">
        {spaces.map((space) => (
          <SpaceRow
            key={space.owner}
            space={space}
            prices={load.me.prices}
            busy={portal.opening === space.owner}
            onUpgrade={() => upgrade.openUpgrade({ owner: space.owner })}
            onAsk={() => upgrade.openAskAdmin({ owner: space.owner })}
            // A space its organisation pays for is billed on the organisation's page, never in a portal of its own.
            onBilling={() =>
              space.paidBy && host
                ? window.location.assign(host.organisationHref(space.paidBy))
                : portal.open(space.owner)
            }
            onOpenBilling={() => setManaging(space.owner)}
            onAddCard={() => portal.addCard(space.owner)}
            onDismissEnded={() => billing?.dismissEnded(space.owner)}
          />
        ))}
      </ul>
      {managed ? (
        <BillingDialog
          owner={managed.owner}
          name={managed.name}
          paid={managed.summary}
          onClose={() => setManaging(null)}
        />
      ) : null}
      {portal.error ? (
        <div className="px-4 pb-4">
          <ErrorNote>{refused ? `${refused}: ${portal.error}` : portal.error}</ErrorNote>
        </div>
      ) : null}
    </div>
  );
}
