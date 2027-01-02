// PUT /api/<items>/<id>/tabs/<tabId>: the editor's whole-tab autosave and nothing else's (each product's
// docs/specs/024-agents/agent-changesets.md "Whole-tab saves and tab renames"; blueprint "The tab PUT"). A token is
// refused; the save is merged with every recorded changeset its editor had not seen and with the room's collaboration
// ledger, then written at the revision it read.
//
// Each api's `routes/tab-put-route.ts` binds this once. The order of the steps is one order for every product, and what
// a product adds to it (its page tree, its form rounds, its Q&A notes) has one named place in it. Every binding is
// required: a product that does nothing at a step says null.

import { restoreHiddenPeople } from '@liveworkspace/api-kit/hidden-people';
import {
  foreignImageIds,
  withoutImageIds,
  type ImageBody,
} from '@liveworkspace/api-kit/image-refs';
import { capStoredName, keepStoredTargetName } from '@liveworkspace/api-kit/stored-name';
import type { TabConnection } from '@liveworkspace/index-client';
import {
  TAB_BASE_REV_HEADER,
  TAB_STALE_BASE,
  saveIsStale,
} from '@liveworkspace/api-schema/tab-delta';
import { SOMEONE, asTabWriter } from '@liveworkspace/automations/room';
import {
  confirmTabConnection,
  connectionToKeep,
  sameConnection,
  tabConnectionOf,
} from '@liveworkspace/index-app';
import type { ItemAccess, ItemRouteContext } from './access';

type TabBody = { id: string; name: string; elements: readonly unknown[] };

/** A tab as its store answers it: its body beside its row's own fields. */
type StoredFields = { rev: number; orderIndex: number; connection?: TabConnection | null };

/** What a save needs of its item: its own row and its next tab place (db/tab-save-<item>.ts). */
export type TabSaveItem = {
  id: string;
  ownerId: string;
  teamId: string | null;
  name: string;
  /** Where a new tab lands: one past the highest place held. */
  nextOrderIndex: number;
};

/** What a whole-tab save wrote: the echo the PUT answers, the elements now stored and the revision written. */
export type SavedTab<T extends TabBody> = {
  tab: T & Record<string, unknown>;
  elements: T['elements'];
  rev: number;
};

type Writer = { id: string; name: string | null; color: string | null };

/** One attempt of a save, as a product's own step reads it: the caller, the item and the tab as it is stored. */
export type SaveStep<C, X, S> = {
  ctx: C;
  item: X;
  tabId: string;
  owner: string;
  /** The one tab the caller's grant is confined to, or null for a grant on the whole item. */
  scope: string | null;
  stored: S | null;
};

/** The new comments a save's writer made, for the emails about them. */
export type SavedComments<X, T extends TabBody, Comment> = {
  item: Pick<X & TabSaveItem, 'id' | 'ownerId' | 'name' | 'teamId'>;
  authorId: string;
  authorName: string | null;
  authorFallbackName: string | null;
  /** A token never does a whole-tab save (refuseTokenTabPut). */
  agent: false;
  comments: () => Comment[];
  tabId: string;
  elements: T['elements'];
};

/** The same, for the phone notifications. */
export type PushedComments<X, T extends TabBody> = {
  item: X;
  tabId: string;
  authorId: string;
  authorName: string | null;
  next: T['elements'];
  previous: T['elements'];
};

export type TabSaveBindings<
  C extends ItemRouteContext<unknown>,
  X extends TabSaveItem,
  T extends TabBody,
  S extends T & StoredFields,
  Ledger extends { tab: T },
  Fetched,
  Page,
  Changes,
  Kept,
  Comment,
  W extends Writer,
> = {
  /** The field a record and a log line name the item by (`documentId`). */
  idKey: string;
  /** What a refused token is told to do instead. */
  tokenMessage: (itemId: string, tabId: string) => string;
  responses: {
    json: (body: unknown, init?: ResponseInit) => Response;
    badRequest: (message: string) => Response;
    notFound: () => Response;
    conflict: (reason: string) => Response;
    payloadTooLarge: () => Response;
  };
  grantOn: (ctx: C, itemId: string) => ItemAccess | null;
  readBody: (ctx: C) => Promise<Record<string, unknown> | Response>;

  /** The body as a tab: a former stored shape (from a browser loaded before a deploy) is migrated, not refused. */
  migrate: (body: Record<string, unknown>) => T;
  /** The structural schema gate, shared with the app: discriminant, required fields, endpoints, array bounds and
   *  unique ids. */
  isValidTab: (tab: T) => boolean;
  /** The byte cap on the single tab: its declared length, or its own when none is declared. */
  tooLarge: (request: Request, tab: T) => boolean;
  /** Whether a tab of this kind may hold a connection to another app's item. */
  mayConnect: (tab: T) => boolean;

  /** How many times a save that lost a race is tried. */
  attempts: number;
  getTab: (env: C['env'], itemId: string, tabId: string) => Promise<S | null>;
  /** The recorded changesets a save meets. */
  changesets: {
    seenHeader: string;
    parseSeen: (header: string | null) => number | null;
    /** How far back a save from an editor too old to say what it has seen is merged. */
    mergeWindowMs: number;
    pages: (
      env: C['env'],
      tabId: string,
      after: { since: number } | { afterRev: number },
    ) => AsyncIterable<Page[]>;
    mergeInto: (tab: T, page: Page[]) => { tab: T; merged: number; superseded: number };
  };
  /** The room's ledger, fetched beside the tab and merged over the save. */
  ledger: {
    fetch: (
      env: C['env'],
      itemId: string,
      tabId: string,
      cursor: string | null,
    ) => Promise<Fetched>;
    apply: (tab: T, fetched: Fetched) => Ledger;
  };
  /** A save merged over the stored tab by what it says it changed (docs/specs/012-collaboration/
   *  collab-race-hardening.md "A save is merged with the stored tab"), so a peer's page or writing it never saw stays;
   *  null for a product whose saves do not say. */
  changes: {
    header: string;
    read: (header: string | null) => Changes | null;
    mergeOver: (stored: S, sent: T, changes: Changes) => T;
  } | null;

  /** Before anything is merged: a refusal, `again` to read the stored tab once more, or null to go on. */
  place:
    | ((step: SaveStep<C, X, S>, save: T, connects: boolean) => Promise<Response | 'again' | null>)
    | null;
  /** The fields a save never writes, kept as stored, in place; what it answers reaches `written`. `mergedRecords` is
   *  how many changesets the save's editor had not seen. */
  keepFields: (step: SaveStep<C, X, S>, body: T, mergedRecords: number) => Kept;
  /** What a grant confined to one tab may not change, kept as stored, and what it may not place, taken out. Called
   *  only for such a grant, and only on a tab that is there. */
  confine: (step: SaveStep<C, X, S> & { stored: S; scope: string }, body: T) => Promise<T>;
  /** The fields another route owns, kept at their newer copy, in place, whoever saves; null for none. */
  keepNewer: ((step: SaveStep<C, X, S>, body: T) => void | Promise<void>) | null;
  /** The profile new comments are signed with, never the client's claim; null for a writer with none. */
  writerOf: (env: C['env'], owner: string, item: X) => Promise<W | null>;
  /** Whether the writer is asked for before the first attempt, overlapping the tab's own reads. */
  asksWriterFirst: boolean;
  /** The elements with every new comment signed by the writer and every stored one still its author's. A writer with
   *  no profile is still the owner: the comments already stored stay locked. */
  sign: (args: {
    elements: T['elements'];
    stored: T['elements'];
    owner: string;
    writer: W | null;
    ledger: Ledger;
  }) => T['elements'];
  /** The last word on what is stored (marks that are other people's, a field the server alone says); null for none. */
  lock: ((step: SaveStep<C, X, S>, tab: T) => T | Promise<T>) | null;

  /** Writes the tab at the revision read, answering the new one. */
  write: (
    step: SaveStep<C, X, S>,
    tab: T,
    at: { orderIndex: number; expected: number; connection: TabConnection | undefined },
  ) => Promise<number>;
  /** Runs a write, answering false when the storage layer measures the tab over its cap. */
  storeTab: (write: () => Promise<unknown>) => Promise<boolean>;
  isStale: (err: unknown) => boolean;
  /** Whether a save that makes its tab says who made it, for a Tab Added rule (docs/specs/013-workspace/
   *  automations.md). */
  saysWhoMadeTab: boolean;

  /** What a product does once the tab is in, before the answer; null for nothing. */
  written:
    | ((
        step: SaveStep<C, X, S>,
        saved: { tab: T; rev: number; writer: W | null; kept: Kept },
      ) => Promise<void>)
    | null;
  indexApp: (env: C['env']) => Parameters<typeof confirmTabConnection>[0];
  /** Tells the item's room that the tab is stored at `rev`, for everyone to read it. Called for a save whose editor had
   *  no open room to tell it in: a page that closed or reloaded, or one just back online. */
  tellRoom: (env: C['env'], itemId: string, tabId: string, rev: number) => Promise<unknown>;
  /** The writer's own new comments in this save, read from the authors the server just set, and who is told of them
   *  by email and on their phone. Null in a product whose elements take no comments. */
  comments: {
    newBy: (next: T['elements'], previous: T['elements'], owner: string) => Comment[];
    email: (env: C['env'], mail: SavedComments<X, T, Comment>) => Promise<unknown>;
    /** Null tells nobody. */
    push: (ctx: C, news: PushedComments<X, T>) => Promise<unknown> | null;
  } | null;
  /** The saved elements as the saver reads them: the answer hides what the tab read hides from them. */
  forReader: (elements: T['elements'], owner: string, itemOwnerId: string) => T['elements'];
};

type MergeOutcome<T> = { tab: T; records: number; merged: number; superseded: number };

/** A product's tab PUT, its delta save's way in beside it. */
export type TabPut<C, X, T extends TabBody, S> = {
  /** A token never does a whole-tab save (CS45): answered before anything is read. */
  refuseTokenTabPut: (ctx: C, itemId: string, tabId: string) => Response | null;
  /** The caller has passed the edit gate for this tab. */
  handleTabPut: (ctx: C, item: X, tabId: string, owner: string) => Promise<Response>;
  /** The whole-tab save's pipeline, from the body on: the PUT's, and the delta save's with the tab it rebuilt
   *  (docs/specs/006-document/delta-saves.md). `stored` is a read the caller already made, used by the first attempt
   *  in place of its own; a lost race reads again. Answers a Response for any refusal. */
  writeTabSave: (
    ctx: C,
    item: X,
    tabId: string,
    owner: string,
    read: Record<string, unknown>,
    opts?: { stored?: S | null },
  ) => Promise<Response | SavedTab<T>>;
};

/** Called twice, so a product names its context, item and tabs (`createTabPut<Ctx, Item, Tab, StoredTab>()`) and the
 *  rest is read off its bindings. */
export const createTabPut =
  <
    C extends ItemRouteContext<unknown>,
    X extends TabSaveItem,
    T extends TabBody,
    S extends T & StoredFields,
  >() =>
  <Ledger extends { tab: T }, Fetched, Page, Changes, Kept, Comment, W extends Writer>(
    b: TabSaveBindings<C, X, T, S, Ledger, Fetched, Page, Changes, Kept, Comment, W>,
  ): TabPut<C, X, T, S> =>
    tabPut(b);

function tabPut<
  C extends ItemRouteContext<unknown>,
  X extends TabSaveItem,
  T extends TabBody,
  S extends T & StoredFields,
  Ledger extends { tab: T },
  Fetched,
  Page,
  Changes,
  Kept,
  Comment,
  W extends Writer,
>(b: TabSaveBindings<C, X, T, S, Ledger, Fetched, Page, Changes, Kept, Comment, W>) {
  const { json, badRequest, notFound, conflict, payloadTooLarge } = b.responses;

  // Fields of the stored record, not of the tab body; a client echoing them back never stores them (CS32).
  // `connection` is the tab's own column (connected-tabs.md), read from the save on its own (connectionToKeep).
  const RECORD_FIELDS = ['rev', b.idKey, 'orderIndex', 'updatedAt', 'connection'];
  const where = (itemId: string, tabId: string) => ({ [b.idKey]: itemId, tabId });

  function refuseTokenTabPut(ctx: C, itemId: string, tabId: string): Response | null {
    if (!ctx.token) return null;
    console.info('[changeset] whole-tab-refused', {
      ...where(itemId, tabId),
      tokenId: ctx.token.id,
    });
    return json(
      { error: 'use_changesets', message: b.tokenMessage(itemId, tabId) },
      { status: 405 },
    );
  }

  async function handleTabPut(ctx: C, item: X, tabId: string, owner: string): Promise<Response> {
    const read = await b.readBody(ctx);
    if (read instanceof Response) return read;
    const saved = await writeTabSave(ctx, item, tabId, owner, read);
    if (saved instanceof Response) return saved;
    const elements = b.forReader(saved.elements, owner, item.ownerId);
    return json({ tab: { ...saved.tab, elements } });
  }

  async function writeTabSave(
    ctx: C,
    item: X,
    tabId: string,
    owner: string,
    read: Record<string, unknown>,
    opts: { stored?: S | null } = {},
  ): Promise<Response | SavedTab<T>> {
    const { request, env } = ctx;
    const id = item.id;
    const received = b.migrate(read);
    if (!b.isValidTab(received)) return badRequest('invalid tab');
    // The body cap bounds the whole request; this bounds one tab's element and comment tree.
    if (b.tooLarge(request, received)) return payloadTooLarge();
    const incoming = withoutRecordFields({ ...received, id: tabId });
    // A connected tab the editor adds, or connects again (connected-tabs.md "Connecting"): exactly
    // `{ id, app, itemId }`, after the index made the connection for this tab. The index opens it only here.
    const sentConnection = b.mayConnect(received) ? tabConnectionOf(received) : undefined;
    const seenHeader = request.headers.get(b.changesets.seenHeader);
    const seen = b.changesets.parseSeen(seenHeader);
    if (seenHeader !== null && seen === null) {
      console.warn('[changeset] seen-invalid', {
        ...where(id, tabId),
        length: seenHeader.length,
      });
    }
    const early = b.asksWriterFirst ? b.writerOf(env, owner, item) : null;
    // What this save changed, by id. Absent (an editor from before it) or unreadable, the tab is stored as sent.
    const changesHeader = b.changes ? request.headers.get(b.changes.header) : null;
    const changes = b.changes ? b.changes.read(changesHeader) : null;
    if (changesHeader !== null && changes === null) {
      console.warn('[tab-save] changes-invalid', {
        ...where(id, tabId),
        length: changesHeader.length,
      });
    }
    const scope = b.grantOn(ctx, id)?.tabScope ?? null;
    for (let attempt = 1; attempt <= b.attempts; attempt += 1) {
      // The stored tab, the changesets this editor had not seen and the room's ledger, read together. Changesets
      // merge first, so their before-image compare sees the save as sent; then the ledger.
      const [stored, merge, fetched] = await Promise.all([
        attempt === 1 && opts.stored !== undefined ? opts.stored : b.getTab(env, id, tabId),
        mergeUnseenChangesets(ctx, incoming, seen),
        b.ledger.fetch(env, id, tabId, request.headers.get('X-Room-Cursor')),
      ]);
      // Someone else saved since the copy this save was made over (docs/specs/006-document/delta-saves.md "A save over
      // a newer copy"): the editor reads the tab again and puts its edits on top, rather than write over theirs.
      if (saveIsStale(request.headers.get(TAB_BASE_REV_HEADER), stored?.rev)) {
        console.info('[tab-save] stale-base', { tabId, attempt });
        return conflict(TAB_STALE_BASE);
      }
      // A tab-scoped link writes its own tab and never makes one (docs/specs/013-workspace/tab-scoped-share-links.md):
      // its tab gone is a 404, so an open editor's autosave racing the owner's delete cannot bring it back.
      if (scope !== null && !stored) return notFound();
      const step: SaveStep<C, X, S> = { ctx, item, tabId, owner, scope, stored };
      const placed = b.place ? await b.place(step, incoming, sentConnection !== undefined) : null;
      if (placed === 'again') continue;
      if (placed) return placed;
      const ledger = b.ledger.apply(merge.tab, fetched);
      // A copy: each attempt starts again from the save as sent, merged over the tab as this attempt read it, with
      // every id a Viewer's copy had hidden put back from the stored tab first, so no rule below reads a placeholder
      // and no save wipes an id (docs/specs/013-workspace/share-roles.md "Ids a Viewer sees").
      const sent = restoreHiddenPeople(ledger.tab, stored);
      let body: T =
        b.changes && stored && changes ? b.changes.mergeOver(stored, sent, changes) : { ...sent };
      // The name cap (docs/specs/006-document/name-length.md): a new or changed name is shortened; an autosave
      // echoing the stored name unchanged keeps it.
      body.name = capStoredName(body.name, stored?.name ?? null, 'tab');
      const kept = b.keepFields(step, body, merge.records);
      if (scope !== null && stored) body = await b.confine({ ...step, scope, stored }, body);
      // Data-loss backstop (docs/specs/006-document/per-tab-storage.md): refuse to blank a tab that holds content
      // unless the editor marks the empty write intentional (`X-Allow-Empty: 1`, set only when it had the tab's
      // content authoritatively loaded).
      if (
        body.elements.length === 0 &&
        stored &&
        stored.elements.length > 0 &&
        request.headers.get('X-Allow-Empty') !== '1'
      ) {
        return conflict('empty_tab_overwrite_blocked');
      }
      await b.keepNewer?.(step, body);
      const orderIndex = stored?.orderIndex ?? item.nextOrderIndex;
      // Newly added comments carry the resolved owner's profile, never the client's claim
      // (docs/specs/014-identity/auth-and-guest-access.md).
      const writer = await (early ?? b.writerOf(env, owner, item));
      const previous: T['elements'] = stored?.elements ?? [];
      const signed: T = {
        ...body,
        elements: b.sign({ elements: body.elements, stored: previous, owner, writer, ledger }),
      };
      const sanitised = b.lock ? await b.lock(step, signed) : signed;
      const connection = connectionToKeep(sentConnection, {
        exists: stored !== null,
        connection: stored?.connection ?? null,
      });
      let rev = 0;
      try {
        // The merged tab may outgrow the request: the storage layer measures what it stores
        // (docs/specs/015-api/api.md "Tab size").
        const store = () =>
          b.storeTab(async () => {
            rev = await b.write(step, sanitised, {
              orderIndex,
              expected: stored?.rev ?? 0,
              connection,
            });
          });
        const by = async () => ({
          by: {
            id: owner,
            name: writer?.name ?? SOMEONE.name,
            color: writer?.color ?? SOMEONE.color,
          },
          role: 'editor' as const,
        });
        const fits = await (stored || !b.saysWhoMadeTab
          ? store()
          : asTabWriter(env as object, 'tab_added', by, store));
        if (!fits) return payloadTooLarge();
      } catch (err) {
        if (!b.isStale(err)) throw err;
        console.warn('[changeset] lost-race', { ...where(id, tabId), attempt, write: 'save' });
        continue;
      }
      logMerge(id, tabId, merge);
      await b.written?.(step, { tab: sanitised, rev, writer, kept });
      // The tab holding a new connection is in: the index confirms it, or its sweep takes it back within the hour.
      const connected = connection ?? stored?.connection;
      if (connection && !sameConnection(connection, stored?.connection)) {
        ctx.waitUntil?.(confirmTabConnection(b.indexApp(env), id, tabId, connection));
      }
      tellOfComments(step, sanitised, previous, writer?.name ?? null);
      // An editor whose room is open says where it stood in it, and relays its own save once this answers.
      if (request.headers.get('X-Room-Cursor') === null)
        ctx.waitUntil?.(b.tellRoom(env, id, tabId, rev));
      // Echo what was just written instead of reading it back; folder is link metadata the client strips before
      // persisting, so it is absent by design.
      return {
        tab: {
          ...sanitised,
          id: tabId,
          name: body.name,
          [b.idKey]: id,
          orderIndex,
          updatedAt: Date.now(),
          rev,
          ...(connected ? { connection: connected } : {}),
        },
        elements: sanitised.elements,
        rev,
      };
    }
    return conflict('tab_busy');
  }

  /** An edit-role visitor adding a comment notifies the owner (docs/specs/014-identity/transactional-email.md #1); on
   *  a team item, the teammates the writer's new comments @-mention hear of it (docs/specs/012-collaboration/
   *  comment-mentions.md). Then the phones (docs/specs/014-identity/phone-notifications.md), email or not. */
  function tellOfComments(
    { ctx, item, tabId, owner }: SaveStep<C, X, S>,
    saved: T,
    previous: T['elements'],
    authorName: string | null,
  ): void {
    const { comments } = b;
    if (!comments || !ctx.waitUntil) return;
    const { id, ownerId, name, teamId } = item;
    ctx.waitUntil(
      comments.email(ctx.env, {
        item: { id, ownerId, name, teamId },
        authorId: owner,
        authorName,
        authorFallbackName: ctx.accountEmail,
        agent: false,
        comments: () => comments.newBy(saved.elements, previous, owner),
        tabId,
        elements: saved.elements,
      }),
    );
    const pushed = comments.push(ctx, {
      item,
      tabId,
      authorId: owner,
      authorName,
      next: saved.elements,
      previous,
    });
    if (pushed) ctx.waitUntil(pushed);
  }

  /** Every recorded changeset of this tab after the revision the editor has seen, or, from an editor too old to say
   *  (no header), those of the merge window, page by page. */
  async function mergeUnseenChangesets(
    ctx: C,
    save: T,
    seen: number | null,
  ): Promise<MergeOutcome<T>> {
    const after =
      seen === null ? { since: Date.now() - b.changesets.mergeWindowMs } : { afterRev: seen };
    let outcome: MergeOutcome<T> = { tab: save, records: 0, merged: 0, superseded: 0 };
    for await (const page of b.changesets.pages(ctx.env, save.id, after)) {
      const step = b.changesets.mergeInto(outcome.tab, page);
      outcome = {
        tab: step.tab,
        records: outcome.records + page.length,
        merged: outcome.merged + step.merged,
        superseded: outcome.superseded + step.superseded,
      };
    }
    return outcome;
  }

  function logMerge(itemId: string, tabId: string, merge: MergeOutcome<T>): void {
    if (merge.merged > 0) {
      console.info('[changeset] merged-on-save', {
        ...where(itemId, tabId),
        records: merge.records,
        elements: merge.merged,
      });
    }
    if (merge.superseded > 0) {
      console.info('[changeset] superseded-on-save', {
        ...where(itemId, tabId),
        elements: merge.superseded,
      });
    }
  }

  function withoutRecordFields(tab: T): T {
    const copy = { ...tab } as Record<string, unknown>;
    for (const field of RECORD_FIELDS) delete copy[field];
    return copy as unknown as T;
  }

  return { refuseTokenTabPut, handleTabPut, writeTabSave };
}

/** A tab's name is structure (docs/specs/013-workspace/tab-scoped-share-links.md): a tab-scoped editor's save stores
 *  its content under the name the tab already has, and a connected tab's file name kept beside its own
 *  (connected-tabs.md "A tab's own name"). Changes `body` in place. */
export function keepStoredNames<T extends { name: string }>(body: T, stored: T): void {
  body.name = stored.name;
  keepStoredTargetName(body, stored);
}

/** A tab-scoped editor places only images its tab already places or that it uploaded (docs/specs/009-elements/
 *  images.md "A tab-scoped writer places only its own pictures"): another tab's image id written here would make it
 *  this tab's, and the byte read would then serve it to the link. */
export async function withoutForeignPictures<T extends ImageBody>(
  body: T,
  args: Omit<Parameters<typeof foreignImageIds>[0], 'body'>,
): Promise<T> {
  return withoutImageIds(body, await foreignImageIds({ body, ...args }));
}
