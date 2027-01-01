// Sharing and access (docs/specs/019-marketing/marketing-site.md "Feature category pages"), the Collaborate category's
// last cards: editor, participant and view-only links, teams, a
// link's expiry and revoking one. Drawn by
// @liveworkspace/marketing-site's feature-art/sharing, in this product's words and hue.

import { createSharingArt } from '@liveworkspace/marketing-site/components/feature-art/sharing';
import { Pill, YOU } from './canvas-parts';

export const { ShareLinksArt, TeamsArt, ExpiryArt, RevokeArt } = createSharingArt({
  host: 'liveplanner.app',
  you: YOU,
  participantsCan: 'Can add',
  viewers: true,
  shelf: '12 plans',
  accent: {
    tone: 'brand',
    glyph: 'stroke-brand-600 dark:stroke-brand-300',
    folder: 'fill-brand-100 stroke-brand-600 dark:fill-brand-500/20 dark:stroke-brand-300',
    track: 'stroke-brand-100 dark:stroke-brand-500/25',
    ring: 'stroke-brand-500',
    ink: 'fill-brand-700 dark:fill-brand-200',
    solid: 'fill-brand-500',
  },
  Pill,
});
