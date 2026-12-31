'use client';

// The Explorer's Share gets the Community tab for the sites in the person's own spaces while the Community is on
// (docs/specs/025-community/community.md "Publishing"): `ShareHost.community(item)`. Apart from explorer-share-host.ts,
// which the site page loads eagerly for its own Share, so the Community's binding loads only with the Explorer.

import { communityOfferedOn } from '@liveworkspace/community-ui/share';
import type { ShareHost } from '@liveworkspace/explorer';
import { COMMUNITY_UNKNOWN_AUTHOR } from '@livesites/api-schema';
import { communityShareInput, livesitesCommunityHost } from './community-share-host';

/** `account` is the signed-in person, null for a guest; `guestId` is this browser's guest, if any. A guest's own
 *  item gets the tab too, with the note that sharing needs an account and Sign In to Share; their post is never read
 *  (useCommunityShareTab opens it only when signed in), so the host's owner client is never called for them. */
export function explorerCommunity(
  account: { id: string; name: string | null } | null,
  communityOn: boolean,
  guestId: string | null,
): ShareHost['community'] {
  const ownerId = account?.id ?? guestId;
  return (item) => {
    if (item.app !== 'livesites' || !ownerId || !communityOn) return undefined;
    if (!communityOfferedOn(item, ownerId, !!account)) return undefined;
    return communityShareInput({
      // The snapshot's version is the site's last change, so the card preview is read once per change.
      host: livesitesCommunityHost({
        ownerId,
        siteId: item.id,
        version: item.updatedAt,
      }),
      ownerId,
      siteId: item.id,
      siteName: item.title,
      signedIn: !!account,
      communityOn,
      // The Explorer has no participant colour to hand; the listing takes the account's own on publish.
      author: { name: account?.name || 'You', color: COMMUNITY_UNKNOWN_AUTHOR.color },
    });
  };
}
