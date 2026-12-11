// Who a person is at the liveworkspace accounts Worker (liveworkspace/docs/specs/003-accounts/accounts.md "Settings" and
// "Profiles"), which keeps everyone's settings and profile: liveknowledge keeps neither.
//
// An account is `user_…` in both places. A guest is `guest_<uuid>` in both places too, its guest token's `sub`
// (docs/specs/014-identity/auth-and-guest-access.md "Guest token"); a bare UUID (a guest id minted here before
// guest tokens, routes/guest-id.ts) is the accounts Worker's `guest_<uuid>`. Anything else (a made-up header) has no
// place there, and is answered as having nothing stored.

import { isAccountIdShape } from '@liveknowledge/api-schema';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const GUEST_PREFIX = 'guest_';
// The accounts Worker's own limit on an account id (its src/ids.ts USER_ID).
const ACCOUNT_ID = /^user_[A-Za-z0-9]{1,64}$/;

// The id the accounts Worker keeps this owner's settings and profile under, or null when it can't.
export function accountsOwnerOf(ownerId: string): string | null {
  if (isAccountIdShape(ownerId)) return ACCOUNT_ID.test(ownerId) ? ownerId : null;
  if (ownerId.startsWith(GUEST_PREFIX)) {
    return UUID.test(ownerId.slice(GUEST_PREFIX.length)) ? ownerId : null;
  }
  return UUID.test(ownerId) ? `${GUEST_PREFIX}${ownerId}` : null;
}

// Whether an owner is a signed-in account, the only kind with an address, sign-ups and milestones.
export function isAccountOwner(ownerId: string): boolean {
  return ACCOUNT_ID.test(ownerId);
}
