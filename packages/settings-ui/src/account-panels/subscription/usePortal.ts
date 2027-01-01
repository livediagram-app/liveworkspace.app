'use client';

import { useCallback, useState } from 'react';
import type { OwnerScope } from '@liveworkspace/subscription';
import { usePageRestore } from '@liveworkspace/ui';
import { billingErrorMessage, useBilling } from '@liveworkspace/subscription-ui';

/**
 * Opening the billing portal from a Subscription cell (Manage Billing, Update Payment, Keep Pro): which owner's is on
 * its way, and what the service said when it refused. The button stays busy until the page goes, and is let go when
 * Back brings the page out of the browser's cache (busy-buttons.md), as the Upgrade dialog's is: the cache keeps the
 * page as it was left, spinner and all.
 */
export function usePortal(): {
  open: (owner: OwnerScope) => void;
  /** Opens the checkout instead: Add a Card (subscription.md "Whose card pays"). */
  addCard: (owner: OwnerScope) => void;
  opening: OwnerScope | null;
  error: string | null;
  /** Whose button was refused. */
  failed: OwnerScope | null;
} {
  const billing = useBilling();
  const [opening, setOpening] = useState<OwnerScope | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [failed, setFailed] = useState<OwnerScope | null>(null);
  usePageRestore(() => setOpening(null));
  const leave = useCallback(
    (owner: OwnerScope, how: 'portal' | 'checkout') => {
      if (!billing) return;
      setOpening(owner);
      setError(null);
      billing[how](owner).catch((failure: unknown) => {
        setOpening(null);
        setError(billingErrorMessage(failure));
        setFailed(owner);
      });
    },
    [billing],
  );
  const open = useCallback((owner: OwnerScope) => leave(owner, 'portal'), [leave]);
  const addCard = useCallback((owner: OwnerScope) => leave(owner, 'checkout'), [leave]);
  return { open, addCard, opening, error, failed };
}
