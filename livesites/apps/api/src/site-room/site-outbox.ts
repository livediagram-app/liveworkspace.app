// What a site pushes from its Durable Object (liveworkspace/docs/specs/004-index/one-explorer-contracts.md "What an item pushes";
// docs/specs/015-api/api.md "Storage"): its summary to the index (`PUT /app/items/:id/summary`), each changed
// tab's comment threads and actions for the Inbox (`PUT /app/items/:id/collab/:tabId`), who edited it for
// History and their Most Used (`PUT /app/items/:id/events`), all with this app's key, the images it places to
// liveworkspace's media service (`POST /app/refs`, src/media.ts), and the owner's newest save to the liveworkspace
// accounts Worker for its onboarding emails (@liveworkspace/index-app reportOwnerActivity).
//
// The site's triggers fill `outbox` with a key per changed thing (site-schema.ts), in the same transaction as the
// write, so no write path can forget one and a save makes no network call. The room's alarm drains it on idle,
// at most once a minute per site (site-room.ts FLUSH_MIN_GAP_MS), then deletes the keys it pushed. A key written
// again meanwhile has a new id and stays for the next drain. A key whose push fails stays and waits a minute,
// doubling to an hour; one refused for good, or failed 12 times, is parked (@liveworkspace/index-app outbox.ts). The drain is every room's
// (@liveworkspace/index-app room/storage/outbox.ts); this names the site's tables, its Inbox rows and its numbers.

import { collabIndexRowsFromElements, type Element } from '@livesites/design';
import type { ContentSummary, ItemHead } from '@liveworkspace/index-app';
import { CONTENT_RULE, type IndexAppClient, type ItemSummary } from '@liveworkspace/index-client';
import {
  drainRoomOutbox,
  elementsOfTabData,
  keepLeftTeamImages,
  readRoomContentSummary,
  roomItemSummary,
  roomOutbox,
  type RoomDrainResult,
  type RoomImages,
  type RoomSummaryShape,
} from '@liveworkspace/index-app/room/storage/outbox';
import { grantLeavingImages, grantPlacedImages } from '../db/image-grants';
import { keptSnapshotImageIds, scanSnapshotImages } from '../db/image-refs';
import { siteStatsSql } from '../db/tab-stats';
import { indexAppClient } from '../index-service';
import { siteImageIds, mediaClient } from '../media';
import type { SiteEnv } from '../types';
import { getParticipant } from '../accounts/profiles';

// The site's Details numbers, over its `design` tables.
const SUMMARY: RoomSummaryShape = {
  item: 'site',
  statsSql: siteStatsSql('?1'),
  // Kept beside the elements and a site's sections, which the tab's count holds
  // (docs/specs/013-workspace/empty-site-cleanup.md): the site's component library.
  contentWhen: ['EXISTS (SELECT 1 FROM components)'],
};

export const readContentSummary = (env: SiteEnv, siteId: string) =>
  readRoomContentSummary(env.SITE_DB, SUMMARY, siteId);

// The summary as the index keeps it, under the mode of the tab written last.
export const itemSummaryOf = (summary: ContentSummary): ItemSummary => ({
  ...roomItemSummary(summary, summary.stats?.mode ?? 'pages'),
  contentRule: CONTENT_RULE,
});

// Where a person's write to the site is recorded, for History and their Most Used (recordItemEditor).
export const SITE_OUTBOX = roomOutbox('site');

export { DRAIN_TABS } from '@liveworkspace/index-app';

// The images the site places and how it grants them, for the drain below and for leaving a team.
const imagesOf = (env: SiteEnv, siteId: string): RoomImages => ({
  media: mediaClient(env),
  placed: () => siteImageIds(env, siteId),
  grant: (placed, editorKeys, now) => grantPlacedImages(env, siteId, placed, editorKeys, now),
  // The pictures the kept snapshots name count too (liveworkspace/docs/specs/014-snapshots/snapshots.md
  // "Pictures a snapshot holds"). Granted only where placed.
  kept: async () => {
    await scanSnapshotImages(env, siteId);
    return keptSnapshotImageIds(env, siteId);
  },
  leaving: (left, next, ids, now) => grantLeavingImages(env, siteId, left, next, ids, now),
});

// The site is leaving team `left` for `next`, as a grant names them: it keeps the team's pictures it shows
// (room/storage/outbox.ts keepLeftTeamImages).
export const keepLeftTeamPictures = (
  env: SiteEnv,
  siteId: string,
  left: string,
  next: ItemHead,
): Promise<void> => keepLeftTeamImages(imagesOf(env, siteId), left, next);

// One drain (room/storage/outbox.ts drainRoomOutbox). The images key is `media` here.
export function drainOutbox(
  env: SiteEnv,
  siteId: string,
  client: IndexAppClient | null = indexAppClient(env),
): Promise<RoomDrainResult> {
  return drainRoomOutbox({
    env,
    db: env.SITE_DB,
    item: 'site',
    itemId: siteId,
    client,
    collab: {
      rows: async (tab) => ({
        rows: collabIndexRowsFromElements(tab ? elementsOfTabData<Element>(tab.data) : []),
      }),
      // A site's rows name their tab ("Board · Sprint 4").
      tabName: true,
      watch: env.COLLAB,
      participant: (personId) => getParticipant(env, personId),
    },
    summary: { ...SUMMARY, of: itemSummaryOf },
    images: imagesOf(env, siteId),
    imagesKind: 'media',
  });
}
