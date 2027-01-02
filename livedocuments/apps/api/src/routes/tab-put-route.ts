// PUT /api/documents/<id>/tabs/<tabId>: the editor's whole-tab autosave and nothing else's
// (docs/specs/024-agents/agent-changesets.md "Whole-tab saves and tab renames"; blueprint "The tab PUT"). The pipeline
// and its order are @liveworkspace/api-core's (routes/tab-put.ts); this binds it to this app's tabs, store and room,
// and says what is its own at each step.

import {
  createTabPut,
  keepStoredNames,
  withoutForeignPictures,
  type TabPut,
} from '@liveworkspace/api-core/routes/tab-put';
import {
  CHANGESET_MERGE_WINDOW_MS,
  CHANGESET_SEEN_HEADER,
  TAB_SAVE_CAS_ATTEMPTS,
  TAB_SAVE_CHANGES_HEADER,
  parseChangesetSeen,
  readTabSaveChanges,
} from '@livedocuments/api-schema';
import {
  isValidTab,
  mergeSaveOverStored,
  migrateIncomingTab,
  type Tab,
} from '@livedocuments/document';
import { mergeChangesetsIntoSave } from '../changesets/plans';
import { elementsForReader, newCommentsBy, rewriteCommentAuthors } from '../comments';
import { changesetMergePages, getTab, isTabRevStale, upsertTabAtRev } from '../db';
import { imageOwners } from '../db/image-grants';
import type { TabSaveDocument } from '../db/tab-save-document';
import { emailComments } from '../email/comment-emails';
import { indexAppClient } from '../index-service';
import { MAX_TAB_BYTES, bodyExceedsCap, storeTab } from '../limits';
import { mediaOwner } from '../media';
import { getParticipant } from '../person/profiles';
import { pushItemOf, pushNewComments } from '../person/push';
import { badRequest, conflict, json, notFound, payloadTooLarge } from '../responses';
import { applyRoomLedger, fetchRoomLedger, relayTabSaved } from '../room-client';
import { grantOn, readBody, type DocumentRouteContext } from './context';

// The stored tab as getTab answers it.
type StoredTab = NonNullable<Awaited<ReturnType<typeof getTab>>>;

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
  place: null,
  keepFields: () => undefined,
  confine: async ({ ctx, owner, stored }, body) => {
    keepStoredNames(body, stored);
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
  lock: null,
  write: ({ ctx, item }, tab, { orderIndex, expected, connection }) =>
    upsertTabAtRev(ctx.env, item.id, tab, orderIndex, expected, connection),
  storeTab,
  isStale: (err) => isTabRevStale(err),
  saysWhoMadeTab: true,
  written: null,
  indexApp: indexAppClient,
  tellRoom: (...args) => relayTabSaved(...args),
  comments: {
    newBy: newCommentsBy,
    email: (env, { tabId: _tab, elements: _elements, ...mail }) => emailComments(env, mail),
    // An API token never gets here (CS45, refused above).
    push: (ctx, { item, ...news }) =>
      pushNewComments(ctx.env, { ...news, document: pushItemOf(item) }),
  },
  forReader: elementsForReader,
});

export const refuseTokenTabPut: Put['refuseTokenTabPut'] = tabPut.refuseTokenTabPut;
export const handleTabPut: Put['handleTabPut'] = tabPut.handleTabPut;
export const writeTabSave: Put['writeTabSave'] = tabPut.writeTabSave;
