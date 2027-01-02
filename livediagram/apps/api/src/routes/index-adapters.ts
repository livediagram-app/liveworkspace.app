// What the routes an API client (the MCP server, the CLI, any script with an `lwt_` token) still calls on this
// api share, answering from the index (liveworkspace/docs/specs/004-index/one-explorer.md): the index as the caller reaches it, its
// refusals as this api answers them, its pages read in full, and its shapes as the clients have always read them
// (@livediagram/api-schema). Where a document is filed, its Trash and its sharing are the index's; the doors are:
//
//   GET    /api/documents, DELETE /api/documents/:id, POST /api/documents/:id/copy|share   document-index-routes.ts
//   GET    /api/share/:code                                                            share.ts
//   GET    /api/folders                                                                folders.ts
//   GET    /api/teams, /api/teams/:id/library                                          teams.ts
//   GET    /api/trash, POST /api/trash/:id/restore, DELETE /api/trash/:id              trash.ts
//
// The editor calls the index itself, through `/api/index/*`. Each list is paged at the index (at most 200 a
// page); these read at most @liveworkspace/index-app's LIST_PAGES pages (1,000 documents), which is what the clients that call them can use.

import {
  createIndexAdapters,
  folderOf as indexFolderOf,
} from '@liveworkspace/api-core/index-adapters';
import { allPages, listAllFolders } from '@liveworkspace/index-app';
import type { Folder as IndexFolder, Item } from '@liveworkspace/index-client';
import type { Folder, DocumentSummary, ShareLink } from '@livediagram/api-schema';
import { isEditorMode } from '@livediagram/document';
import { recordedIntentOf } from '../document-intent-row';
import { INDEX_APP, indexFor } from '../index-service';
import { json } from '../responses';
import { grantCallerOf, type RouteContext } from './context';

export { allPages };

const adapters = createIndexAdapters({
  app: INDEX_APP,
  indexFor: (ctx: RouteContext) => indexFor(ctx.env, grantCallerOf(ctx)),
  json,
  itemKey: 'documentId',
  intentOf: (item) => ({
    // Whether a Community post lists it is the canvas's own (its Durable Object), not the index's.
    communityListed: false,
    ...recordedIntentOf(item.intent),
  }),
  modeOf: (s) => ({ mode: isEditorMode(s.mode) ? s.mode : ('diagram' as const) }),
  unknown: {},
  linkFields: { purpose: 'share' as const },
});

export const { clientFor, refusal, listItems, listAsked, sharedAsked } = adapters;
export const summaryOf: (item: Item) => DocumentSummary = adapters.summaryOf;
export const folderOf: (folder: IndexFolder) => Folder = indexFolderOf;
export const shareLinkOf: (link: Parameters<typeof adapters.shareLinkOf>[0]) => ShareLink =
  adapters.shareLinkOf;
export const listFolders = listAllFolders;
