'use client';

// Whose tier a space's Trash keeps to (one-explorer-contracts.md "How long the Trash keeps an item", Work Tracker
// 1582), and what its reader may do about it: read from the space itself, so an empty Trash knows it too. The person's
// own subscription, which the page already holds for the plan beside the space's name, lists every space they are in; a
// team they only run through its organisation is asked for on its own, as every other Pro offer asks. A guest's Trash
// keeps Free's days, with nothing to offer before they have an account. With Pro off nothing is asked, and every Trash
// keeps the longest.

import { teamScope, type OwnerScope, type Tier } from '@liveworkspace/subscription';
import { ownerViewOf, spacesOf } from '@liveworkspace/subscription-ui';
import { proOn } from '@liveworkspace/subscription-ui/flag';
import { useOwnerView, useSubscription } from '@liveworkspace/subscription-ui/provider';

export type TrashTier = {
  /** The space's tier; null while it loads or can't be read. */
  tier: Tier | null;
  loading: boolean;
  /** On Free, the one thing its reader may press: See Pro, or Ask an Admin. */
  offer: { action: 'upgrade' | 'ask_admin'; owner: OwnerScope } | null;
};

const UNKNOWN: TrashTier = { tier: null, loading: false, offer: null };
const LOADING: TrashTier = { tier: null, loading: true, offer: null };

export function useTrashTier(team: string | null, signedIn: boolean): TrashTier {
  const load = useSubscription();
  const listed =
    load.status === 'ready' ? spacesOf(load.me).find((s) => s.teamId === team) : undefined;
  const entered = proOn() && load.status === 'ready' && !listed && team ? teamScope(team) : null;
  const view = useOwnerView(entered);
  if (!proOn()) return { tier: 'pro', loading: false, offer: null };
  if (!signedIn || load.status === 'signed_out')
    return { tier: 'free', loading: false, offer: null };
  if (listed) {
    const { tier } = listed.summary;
    return {
      tier,
      loading: false,
      offer:
        tier === 'free'
          ? { action: listed.admin ? 'upgrade' : 'ask_admin', owner: listed.owner }
          : null,
    };
  }
  if (load.status === 'loading' || (entered && view.status === 'loading')) return LOADING;
  const seen = ownerViewOf(view);
  if (!seen?.tier) return UNKNOWN;
  const { tier, action, owner } = seen;
  return {
    tier,
    loading: false,
    offer:
      tier === 'free' && (action === 'upgrade' || action === 'ask_admin')
        ? { action, owner }
        : null,
  };
}
