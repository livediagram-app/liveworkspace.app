// Sharing and access (docs/specs/019-marketing/marketing-site.md "Feature category pages"), the Collaborate category's
// last cards: a link's expiry and revoking one. Its links and teams cards are the ones livesites draws too. Drawn by
// @liveworkspace/marketing-site's feature-art/sharing, in this product's words.

import { YOU } from '@/components/art-tokens';
import { skySharingArt } from '@liveworkspace/marketing-site/components/feature-art/sharing';

export const { ExpiryArt, RevokeArt } = skySharingArt({
  host: 'livedesign.app',
  you: YOU,
  participantsCan: 'Can add',
  viewers: true,
  shelf: null,
});
