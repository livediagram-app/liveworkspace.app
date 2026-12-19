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
  opening: OwnerScope | null;
  error: string | null;
} {
  const billing = useBilling();
  const [opening, setOpening] = useState<OwnerScope | null>(null);
  const [error, setError] = useState<string | null>(null);
  usePageRestore(() => setOpening(null));
  const open = useCallback(
    (owner: OwnerScope) => {
      if (!billing) return;
      setOpening(owner);
      setError(null);
      billing.portal(owner).catch((failure: unknown) => {
        setOpening(null);
        setError(billingErrorMessage(failure));
      });
    },
    [billing],
  );
  return { open, opening, error };
}
