// Sharing and access (docs/specs/019-marketing/marketing-site.md "Feature category pages"), the Collaborate category's
// last cards: editor, participant and view-only links, teams, a
// link's expiry and revoking one. Drawn by
// @liveworkspace/marketing-site's feature-art/sharing, in this product's words.

import { skySharingArt } from '@liveworkspace/marketing-site/components/feature-art/sharing';
import { Avatar, YOU } from './canvas-parts';

export const { ShareLinksArt, TeamsArt, ExpiryArt, RevokeArt } = skySharingArt({
  host: 'livediagram.app',
  you: YOU,
  participantsCan: 'Can add',
  viewers: true,
  shelf: '12 canvases',
  Avatar,
});
