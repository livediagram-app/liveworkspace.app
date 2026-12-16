'use client';

import { useAccountBootstrap } from '@/hooks/persistence/useAccountBootstrap';
import { useLegacyGuestClaim } from '@/hooks/persistence/useLegacyGuestClaim';
import { useSettledOwnerId } from '@/hooks/persistence/useSettledOwnerId';
import { RetiredPartsOffer } from './RetiredPartsOffer';

// What the editor does about this browser's own store once the page knows who it is acting as: claims an old
// livediagram.app guest (docs/specs/014-identity/auth-and-guest-access.md "Returning guests from the old site")
// and offers to move retired parts (docs/specs/006-document/offline-mode.md "Moving retired parts to the other apps").
export function LocalStorePrompts() {
  const { authLoaded, accountUserId } = useAccountBootstrap();
  const ownerId = useSettledOwnerId(authLoaded, accountUserId);
  useLegacyGuestClaim(true, ownerId);
  return <RetiredPartsOffer ownerId={ownerId} />;
}
