// The last seen copy a cloud site warm-opens from (docs/specs/006-site/offline-mode.md "Warm open of a cloud site",
// docs/specs/006-site/blueprints/last-seen-copy.md): the shared copies over this product's own IndexedDB database, followed
// while the site is open (the follower keeps the copy up with its name, tab list and first tab's saves).
import type { LiveDoc } from '@livesites/api-schema';
import { createLastSeenCopies } from '@liveworkspace/workbench/lib/api/last-seen-copies';
import { createLastSeenFollower } from '@liveworkspace/workbench/lib/api/last-seen-follower';
import { createLastSeenStore } from '@liveworkspace/workbench/lib/api/last-seen-store';

const LAST_SEEN_DB = 'livesites-last-seen';

export const lastSeenCopies = createLastSeenFollower<LiveDoc>(
  createLastSeenCopies<LiveDoc, unknown>(createLastSeenStore(LAST_SEEN_DB)),
);
