// What the routes an API client (the MCP server, the CLI, any script with an `lwt_` token) still calls on a product's api
// share, answering from the index (liveworkspace/docs/specs/004-index/one-explorer.md): the index as the caller reaches
// it, its refusals as an api answers them, its pages read in full, and its shapes as the clients have always read them.
// Each list is paged at the index; these read at most @liveworkspace/index-app's LIST_PAGES pages. A product binds its
// routes/index-adapters.ts with its app, its caller and the fields only its item has.

import { isAccessLevel, type AccessLevel } from '@liveworkspace/api-schema/access-levels';
import {
  indexRefusal,
  listAllItems,
  listItemsAsked,
  listSharedAsked,
  type ListAsked,
} from '@liveworkspace/index-app';
import type { Folder, IndexClient, Item, ShareLinkExpiry } from '@liveworkspace/index-client';

export type IndexAdapterBindings<
  C,
  Key extends string,
  Intent extends object,
  Mode extends object,
  Rest extends object,
  LinkRest extends object,
> = {
  /** The product, as the index names it (`INDEX_APP`). */
  app: Parameters<typeof listAllItems>[1];
  /** The index as this caller reaches it; null on a deployment without one. */
  indexFor: (ctx: C) => IndexClient | null;
  json: (body: unknown, init?: ResponseInit) => Response;
  /** The item's id on a share link: `documentId`. */
  itemKey: Key;
  /** What the summary says after its dates (a creation intent the index recorded). */
  intentOf: (item: Item) => Intent;
  /** The stats' editor mode, or nothing for a product whose stats have none. */
  modeOf: (summary: NonNullable<Item['summary']>) => Mode;
  /** What the summary ends with: fields the index does not keep, read as unknown. */
  unknown: Rest;
  /** What a share link says beyond every product's. */
  linkFields: LinkRest;
};

/** A share link as the index answers one. */
export type IndexShareLink = {
  code: string;
  itemId: string;
  level: string;
  tabId: string | null;
  expiry: ShareLinkExpiry;
  expiresAt: number | null;
  createdAt: number;
};

/** An index folder as the clients read one. */
export function folderOf(f: Folder) {
  return {
    id: f.id,
    ownerId: f.ownerId,
    parentId: f.parentId,
    teamId: f.teamId,
    name: f.name,
    createdAt: f.createdAt,
    updatedAt: f.updatedAt,
  };
}

const numberOr = <T>(value: unknown, none: T): number | T =>
  typeof value === 'number' ? value : none;

export function createIndexAdapters<
  C,
  Key extends string,
  Intent extends object,
  Mode extends object,
  Rest extends object,
  LinkRest extends object,
>(bind: IndexAdapterBindings<C, Key, Intent, Mode, Rest, LinkRest>) {
  const { json } = bind;
  return {
    /** The index as this caller reaches it, or the 503 a deployment without one answers. */
    clientFor: (ctx: C): IndexClient | Response =>
      bind.indexFor(ctx) ?? json({ error: 'index_unavailable' }, { status: 503 }),

    /** The index's refusal as this api answers it: its status and code. A share's sign-in refusal carries its domains,
     * for the visitor's restricted page. */
    refusal: (err: unknown): Response => {
      const { status, ...answer } = indexRefusal(err);
      return json(answer, { status });
    },

    /** An index item as the clients' summary of one. */
    summaryOf: (item: Item) => {
      const s = item.summary ?? {};
      const elements = numberOr(s.elements, null);
      return {
        id: item.id,
        ownerId: item.ownerId,
        name: item.title,
        shareable: false,
        shareCode: item.sharedVia,
        folderId: item.folderId,
        teamId: item.teamId,
        source: item.source === 'ai' ? ('mcp' as const) : null,
        savedAt: item.updatedAt,
        createdAt: item.createdAt,
        ...bind.intentOf(item),
        empty: s.empty === true,
        stats:
          elements === null
            ? null
            : {
                ...bind.modeOf(s),
                elements,
                comments: numberOr(s.comments, 0),
                bytes: numberOr(s.bytes, 0),
              },
        ...bind.unknown,
      };
    },

    /** A level this api does not know reads as a Viewer's, the least one. */
    shareLinkOf: (link: IndexShareLink) => {
      const role: AccessLevel = isAccessLevel(link.level) ? link.level : 'view';
      return {
        code: link.code,
        ...({ [bind.itemKey]: link.itemId } as Record<Key, string>),
        role,
        createdAt: link.createdAt,
        expiry: link.expiry,
        expiresAt: link.expiresAt,
        tabId: link.tabId,
        ...bind.linkFields,
      };
    },

    listItems: (client: IndexClient, team: string) => listAllItems(client, bind.app, team),

    /** An API client's list as it asked (@liveworkspace/index-app `listAskedOf`). */
    listAsked: (client: IndexClient, asked: ListAsked) => listItemsAsked(client, bind.app, asked),

    /** What others shared with an API client's person (`shared=1`), as the Explorer's Shared With Me lists it. */
    sharedAsked: (client: IndexClient, asked: ListAsked) =>
      listSharedAsked(client, bind.app, asked),
  };
}
