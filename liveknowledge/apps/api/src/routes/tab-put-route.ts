// PUT /api/documents/<id>/tabs/<tabId>: the editor's whole-tab autosave and nothing else's
// (docs/specs/024-agents/agent-changesets.md "Whole-tab saves and tab renames"; blueprint "The tab PUT"). The pipeline
// and its order are @liveworkspace/api-core's (routes/tab-put.ts); this binds it to this app's tabs, store and room,
// and says what is its own at each step.

import {
  createTabPut,
  keepStoredNames,
  withoutForeignPictures,
  type TabPut,
  type SaveStep,
} from '@liveworkspace/api-core/routes/tab-put';
import {
  CHANGESET_MERGE_WINDOW_MS,
  CHANGESET_SEEN_HEADER,
  TAB_SAVE_CAS_ATTEMPTS,
  TAB_SAVE_CHANGES_HEADER,
  parseChangesetSeen,
  readTabSaveChanges,
} from '@liveknowledge/api-schema';
import {
  holdsDraft,
  isValidTab,
  mergeSaveOverStored,
  migrateIncomingTab,
  withWaiting,
  type Tab,
} from '@liveknowledge/document';
import { mergeChangesetsIntoSave } from '../changesets/plans';
import { elementsForReader, rewriteCommentAuthors } from '../comments';
import {
  changesetMergePages,
  getTab,
  isTabRevStale,
  saveVersionStampStatement,
  upsertTabAtRev,
} from '../db';
import { imageOwners } from '../db/image-grants';
import type { TabSaveDocument } from '../db/tab-save-document';
import { readStoredPages, tabParentRefusal } from '../document-room/page-tree-store';
import { relinkTrashedTab } from '../document-room/page-trash';
import { indexAppClient } from '../index-service';
import { settleCoursesOnPages } from '../knowledge/course-settle';
import { pageCreatorOf } from '../knowledge/knowledge-caller';
import { notePageWrite, savedPageChanged } from '../knowledge/page-authors';
import { keepStoredKnowledge, ownerPatch } from '../knowledge/page-knowledge';
import { savedWriter } from '../knowledge/page-writer';
import { knowledgePagesMax, pageTreeConflict } from '../knowledge/tier-limits';
import { noteWatched, personActor } from '../knowledge/watch-notes';
import { MAX_TAB_BYTES, bodyExceedsCap, storeTab } from '../limits';
import { mediaOwner } from '../media';
import { getParticipant } from '../person/profiles';
import { badRequest, conflict, json, notFound, payloadTooLarge } from '../responses';
import { tellOfSave } from '../tell-of-save';
import { applyRoomLedger, fetchRoomLedger, relayPages } from '../room-client';
import { grantOn, readBody, type DocumentRouteContext } from './context';

// The stored tab as getTab answers it.
type StoredTab = NonNullable<Awaited<ReturnType<typeof getTab>>>;
type Step = SaveStep<DocumentRouteContext, TabSaveDocument, StoredTab>;

// Before anything is merged: a page in the Trash saved again (an Undo, or a peer still writing in it) is linked back
// first, and read again as stored (knowledgebases-and-pages.md "The page Trash"). Then the page tree's check
// (docs/specs/030-knowledgebase/blueprints/page-tree.md "The room's check"): a new page past the limit, or a page
// placed where the tree does not take it, is refused. A tab-scoped editor never moves its page in the tree: its save
// keeps the stored parent (links-and-embeds.md "Share roles": the tree is structure). A stored page saved where it
// already sits reads nothing more.
async function placePage(
  { ctx, item, tabId, scope, stored }: Step,
  save: Tab,
  connects: boolean,
): Promise<Response | 'again' | null> {
  const { env } = ctx;
  if (!stored && scope === null && (await relinkTrashedTab(env, item.id, tabId))) {
    await settleCoursesOnPages(env, [tabId], Date.now());
    return 'again';
  }
  const parent = scope !== null ? stored?.parent : save.parent;
  if (stored && (stored.parent ?? undefined) === (parent ?? undefined)) return null;
  // A save holding a connection is a connected row, which never meets the page limit (links-and-embeds.md).
  const pages = await readStoredPages(env, item.id);
  const refused = tabParentRefusal(pages, tabId, parent, connects, knowledgePagesMax());
  if (!refused) return null;
  console.warn('[tab-save] page tree refused', { documentId: item.id, tabId, reason: refused });
  return pageTreeConflict(refused);
}

// What a stored page save leaves behind it. `kept` is the page's new owner when this save gave it one.
async function notePageSaved(
  { ctx, item, tabId, owner, stored }: Step,
  saved: {
    tab: Tab;
    rev: number;
    writer: Awaited<ReturnType<typeof getParticipant>>;
    kept: string | null;
  },
): Promise<void> {
  const { env } = ctx;
  const { tab, rev, writer, kept: creator } = saved;
  // The page's new owner to every open editor, its maker's included: the save it sent carried none.
  if (creator) {
    const patch = [ownerPatch(tabId, creator)];
    const told = relayPages(env, item.id, patch, '[knowledge]').catch(() => 0);
    if (ctx.waitUntil) ctx.waitUntil(told);
    else await told;
  }
  // Who made the page and who last changed it (knowledge/page-authors.ts), for Page Health: a draft's autosave is
  // not a change to the page (docs/specs/030-knowledgebase/editing.md "Save").
  // A Save keeps a version of the page as saved (the save trigger, VH1a), which names the person who pressed Save.
  if (savedPageChanged(stored, tab))
    await notePageWrite(
      env,
      tabId,
      savedWriter(owner, writer?.name),
      undefined,
      writer && !holdsDraft(tab)
        ? [
            saveVersionStampStatement(env, tabId, rev, {
              id: owner,
              name: writer.name,
              color: writer.color,
            }),
          ]
        : [],
    );
  // A stored page saved under a new parent is a move to its watchers (watching.md "Moved").
  if (stored && (stored.parent ?? undefined) !== (tab.parent ?? undefined))
    await noteWatched(env, { tabs: [tabId], kind: 'moved', actor: personActor(env, owner) });
  // Who hears of the comments and assignments readers have from this save on. Never an API token's: it does no
  // whole-tab save (CS45, refused below).
  ctx.waitUntil?.(
    tellOfSave(env, {
      item,
      next: tab,
      stored,
      writer: {
        id: owner,
        name: writer?.name ?? null,
        fallbackName: ctx.accountEmail,
        agent: false,
      },
    }),
  );
}

type Put = TabPut<DocumentRouteContext, TabSaveDocument, Tab, StoredTab>;

const tabPut: Put = createTabPut<DocumentRouteContext, TabSaveDocument, Tab, StoredTab>()({
  idKey: 'documentId',
  tokenMessage: (documentId, tabId) =>
    `Agents and scripts write tabs with changesets: POST /api/documents/${documentId}/tabs/${tabId}/changesets`,
  responses: { json, badRequest, notFound, conflict, payloadTooLarge },
  grantOn,
  readBody,
  migrate: (body) => migrateIncomingTab(body) as Tab,
  isValidTab,
  tooLarge: (request, tab) => bodyExceedsCap(request, tab, MAX_TAB_BYTES),
  mayConnect: () => true,
  attempts: TAB_SAVE_CAS_ATTEMPTS,
  getTab: (...args) => getTab(...args),
  changesets: {
    seenHeader: CHANGESET_SEEN_HEADER,
    parseSeen: parseChangesetSeen,
    mergeWindowMs: CHANGESET_MERGE_WINDOW_MS,
    pages: (...args) => changesetMergePages(...args),
    mergeInto: mergeChangesetsIntoSave,
  },
  ledger: {
    fetch: (...args) => fetchRoomLedger(...args),
    apply: (...args) => applyRoomLedger(...args),
  },
  changes: {
    header: TAB_SAVE_CHANGES_HEADER,
    read: readTabSaveChanges,
    mergeOver: mergeSaveOverStored,
  },
  place: placePage,
  // A page's knowledge fields are the knowledge routes' to write (knowledge/page-knowledge.ts): a whole-tab save
  // keeps what is stored, so an editor that has not heard of a Verify cannot undo it. A new page's owner is the
  // signed-in person making it, from the credentials, never the body (verification.md "The owner").
  keepFields: ({ ctx, stored }, body) => {
    const creator = pageCreatorOf(ctx);
    return keepStoredKnowledge(body, stored, creator) ? creator : null;
  },
  confine: async ({ ctx, owner, stored }, body) => {
    keepStoredNames(body, stored);
    // Nor does it move its page in the tree, whatever the body names or leaves out.
    if (stored.parent === undefined) delete body.parent;
    else body.parent = stored.parent;
    return withoutForeignPictures(body, {
      stored,
      ownersOf: (ids) => imageOwners(ctx.env, ids),
      writer: () => mediaOwner(owner),
      teams: ctx.teams ?? null,
    });
  },
  keepNewer: null,
  // Remembered per isolate for a minute (person/profiles.ts), so a run of autosaves asks once.
  writerOf: (env, owner) => getParticipant(env, owner),
  asksWriterFirst: false,
  sign: ({ elements, stored, owner, writer, ledger }) =>
    rewriteCommentAuthors(
      elements,
      stored,
      writer ?? { id: owner, name: '', color: '', createdAt: 0 },
      ledger.commentAuthors,
    ),
  // What waits for Save, by the server's marks alone (editing.md "Who hears of a comment or an action, and when").
  lock: ({ stored, owner }, tab) => withWaiting(tab, stored, owner),
  write: ({ ctx, item }, tab, { orderIndex, expected, connection }) =>
    upsertTabAtRev(ctx.env, item.id, tab, orderIndex, expected, connection),
  storeTab,
  isStale: (err) => isTabRevStale(err),
  saysWhoMadeTab: true,
  written: notePageSaved,
  indexApp: indexAppClient,
  // Told of in `written` (tell-of-save.ts), which knows what of the page a draft still holds.
  comments: null,
  forReader: elementsForReader,
});

export const refuseTokenTabPut: Put['refuseTokenTabPut'] = tabPut.refuseTokenTabPut;
export const handleTabPut: Put['handleTabPut'] = tabPut.handleTabPut;
export const writeTabSave: Put['writeTabSave'] = tabPut.writeTabSave;
