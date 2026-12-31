// The grant the index signs for one person and one item, and the answer that carries it
// (liveworkspace/docs/specs/004-index/one-explorer-contracts.md "Grants").

import type { App, Level } from './constants';

// The grant: an ES256 JWT signed by the index.
export type GrantClaims = {
  iss: string;
  // The item's app.
  aud: App;
  // `user_…`, `guest_…`, or `link:<code>` for a link visitor with no identity.
  sub: string;
  item: string;
  level: Level;
  tab: string | null;
  team: string | null;
  // The item's owner as the index has it now. Absent from a grant signed before the index named it.
  owner?: string;
  // Set on a grant for an item in the Trash (only its owner and team are granted one): the app answers it as
  // trashed (410 `document_trashed` on livediagram), not as missing.
  trashed?: true;
  // The share code the access came through, whoever holds the grant (a person who opened the link before
  // included), so an app never has to take the caller's word for it. Absent for the owner and the team.
  link?: string;
  // The access came through a site's link (one-explorer-contracts.md "A site's link"): content alone.
  site?: true;
  iat: number;
  // The same moment as `iat` in epoch milliseconds (one-explorer-contracts.md "Grants"). Absent from a grant signed
  // before the index added it: such a grant orders only to the second.
  iatMs?: number;
  exp: number;
  jti: string;
};

export type GrantResponse = {
  grant: string;
  level: Level;
  tabId: string | null;
  // Epoch ms.
  expiresAt: number;
  // The item is in the Trash (as the grant's `trashed` claim says).
  trashed?: true;
  // The share code the access came through (the grant's `link` claim), sent or not: a visitor reopening the item by
  // its own address is still that link's visitor. Absent for the owner and the team.
  link?: string;
};
