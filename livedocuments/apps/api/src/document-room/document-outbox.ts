// What a document pushes from its Durable Object (liveworkspace/docs/specs/004-index/one-explorer-contracts.md "What an item
// pushes"; docs/specs/015-api/api.md "Storage"): its summary to the index (`PUT /app/items/:id/summary`), each
// changed tab's comment threads and actions for the Inbox (`PUT /app/items/:id/collab/:tabId`) and who edited it for
// History and their Most Used (`PUT /app/items/:id/events`), all with this app's key through
// @liveworkspace/index-app's drainIndexOutbox; the images it places to liveworkspace's media service
// (liveworkspace/docs/specs/006-media/media.md "References"); and the owner's newest save to the liveworkspace accounts Worker for
// its onboarding emails (person/account-app.ts reportOwnerActivity).
//
// The document's triggers fill `outbox` with a key per changed thing (document-schema.ts), in the same transaction
// as the write, so no write path can forget one and a save makes no network call. The room's alarm drains it on
// idle, at most once a minute (document-room.ts), then deletes the keys it pushed. A key written again meanwhile has
// a new id and stays for the next drain. A key whose push fails stays and waits a minute, doubling to an hour; one
// refused for good, or failed 12 times, is parked (@liveworkspace/index-app outbox.ts), and a drain the index answers
// in full lets it back in for one more try, at most once a day (outbox-parked.ts). The drain is every room's
// (@liveworkspace/index-app room/storage/outbox.ts); this names the document's tables, its Inbox rows and its numbers.

import {
  articlesOf,
  collabIndexRowsFromElements,
  withNoteRowQuotes,
  type CollabIndexRows,
  type Element,
} from '@livedocuments/document';
import type { ContentSummary, ItemHead } from '@liveworkspace/index-app';
import type { IndexAppClient, ItemSummary } from '@liveworkspace/index-client';
import {
  drainRoomOutbox,
  forgetRoomImageRefs,
  keepLeftTeamImages,
  readRoomContentSummary,
  roomItemSummary,
  roomOutbox,
  type RoomDrainResult,
  type RoomImages,
  type RoomSummaryShape,
} from '@liveworkspace/index-app/room/storage/outbox';
import { grantLeavingImages, grantPlacedImages } from '../db/image-grants';
import {
  documentImageIds,
  keptSnapshotImageIds,
  keptVersionImageIds,
  scanSnapshotImages,
  scanVersionImages,
} from '../db/image-refs';
import { documentStatsSql } from '../db/tab-stats';
import { indexAppClient } from '../index-service';
import { mediaClient } from '../media';
import type { DocumentEnv } from '../types';
import { getParticipant } from '../person/profiles';

// The document's Details numbers. An article's writing counts as content beside the elements.
const SUMMARY: RoomSummaryShape = {
  statsSql: documentStatsSql('?1'),
  contentWhen: ["EXISTS (SELECT 1 FROM json_each(t.data, '$.articles'))"],
  // The first tab's first page's kind, once chosen (one-explorer-contracts.md "What an item pushes"): the Explorer
  // calls the document a slide deck, an article, an infographic or flashcards by it.
  leadSql: "CASE WHEN json_valid(t.data) THEN json_extract(t.data, '$.pages[0].kind') END",
};

const PAGE_KINDS: ReadonlySet<string> = new Set(['slide', 'article', 'infographic', 'flashcard']);

export const readContentSummary = (env: DocumentEnv, documentId: string) =>
  readRoomContentSummary(env.DOCUMENT_DB, SUMMARY, documentId);

// The summary as the index keeps it: a document has one mode, Pages, and the kind its first page leads with.
export const itemSummaryOf = (summary: ContentSummary): ItemSummary => ({
  ...roomItemSummary(summary, 'pages'),
  ...(summary.lead && PAGE_KINDS.has(summary.lead) ? { pageKind: summary.lead } : {}),
});

// Where a person's write to the document is recorded, for History and their Most Used (recordItemEditor).
export const DOCUMENT_OUTBOX = roomOutbox();

// A purged document places nothing: the media service is told so, and the images only it placed can be swept.
export const forgetImageRefs = (
  env: Pick<DocumentEnv, 'MEDIA_KEY' | 'MEDIA_URL'>,
  documentId: string,
): Promise<void> => forgetRoomImageRefs(mediaClient(env), documentId);

export { DRAIN_TABS } from '@liveworkspace/index-app';

// A tab's Inbox rows, a margin note's thread and action titled by the words it is on rather than "Untitled"
// (docs/specs/007-editor/article-pages.md "Its name"). The writing is parsed only when a row is a note's.
export function tabCollabRows(data: string | undefined): CollabIndexRows {
  // One parse of the tab's body serves its elements and, only when a row is a note's, its writing.
  const body = data === undefined ? undefined : parsedTabBody(data);
  const elements: Element[] =
    body && Array.isArray((body as { elements?: unknown }).elements)
      ? (body as { elements: Element[] }).elements
      : [];
  return withNoteRowQuotes(collabIndexRowsFromElements(elements), elements, () => articlesOf(body));
}

const parsedTabBody = (data: string): object | undefined => {
  try {
    const body: unknown = JSON.parse(data);
    return body && typeof body === 'object' ? body : undefined;
  } catch {
    return undefined;
  }
};

// The images the document places and how it grants them, for the drain below and for leaving a team.
const imagesOf = (env: DocumentEnv, documentId: string): RoomImages => ({
  media: mediaClient(env),
  placed: () => documentImageIds(env, documentId),
  grant: (placed, editorKeys, now) => grantPlacedImages(env, documentId, placed, editorKeys, now),
  // The pictures the kept versions hold count too, after the tabs' own, so restoring a version never meets a
  // swept picture (docs/specs/006-document/version-history.md "Pictures a version holds"), and so do those the
  // kept snapshots name (liveworkspace/docs/specs/014-snapshots/snapshots.md "Pictures a snapshot holds").
  // Granted only where placed.
  kept: async () => {
    await scanVersionImages(env, documentId);
    await scanSnapshotImages(env, documentId);
    return [
      ...(await keptVersionImageIds(env, documentId)),
      ...(await keptSnapshotImageIds(env, documentId)),
    ];
  },
  leaving: (left, next, ids, now) => grantLeavingImages(env, documentId, left, next, ids, now),
});

// The document is leaving team `left` for `next`, as a grant names them: it keeps the team's pictures it shows
// (room/storage/outbox.ts keepLeftTeamImages).
export const keepLeftTeamPictures = (
  env: DocumentEnv,
  documentId: string,
  left: string,
  next: ItemHead,
): Promise<void> => keepLeftTeamImages(imagesOf(env, documentId), left, next);

// One drain (room/storage/outbox.ts drainRoomOutbox). A connected tab that has left (`connection_left`, keyed by its
// connection id and tab id and written with the tab's delete, db/tabs.ts) goes to the index as its removal, and a
// failed one waits and is tried again like any key (liveworkspace/docs/specs/004-index/connected-tabs.md "Removing").
export function drainOutbox(
  env: DocumentEnv,
  documentId: string,
  client: IndexAppClient | null = indexAppClient(env),
): Promise<RoomDrainResult> {
  return drainRoomOutbox({
    env,
    db: env.DOCUMENT_DB,
    itemId: documentId,
    client,
    collab: {
      rows: async (tab) => ({ rows: tabCollabRows(tab?.data) }),
      watch: env.COLLAB,
      participant: (personId) => getParticipant(env, personId),
    },
    summary: { ...SUMMARY, of: itemSummaryOf },
    images: imagesOf(env, documentId),
  });
}
