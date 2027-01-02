// PUT /api/designs/<id>/tabs/<tabId>: the editor's whole-tab autosave and nothing else's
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
} from '@livedesign/api-schema';
import {
  componentRefIds,
  isInstance,
  isValidTab,
  mergeSaveOverStored,
  migrateIncomingTab,
  type Tab,
} from '@livedesign/design';
import { mergeChangesetsIntoSave } from '../changesets/plans';
import { elementsForReader, newCommentsBy, rewriteCommentAuthors } from '../comments';
import { changesetMergePages, getTab, isTabRevStale, upsertTabAtRev } from '../db';
import { componentIdsUsedBy } from '../db/components';
import { imageOwners } from '../db/image-grants';
import type { TabSaveDesign } from '../db/tab-save-design';
import { emailComments } from '../email/comment-emails';
import { indexAppClient } from '../index-service';
import { MAX_TAB_BYTES, bodyExceedsCap, storeTab } from '../limits';
import { mediaOwner } from '../media';
import { getParticipant } from '../accounts/profiles';
import { pushItemOf, pushNewComments } from '../accounts/push';
import { badRequest, conflict, json, notFound, payloadTooLarge } from '../responses';
import { applyRoomLedger, fetchRoomLedger, relayTabSaved } from '../room-client';
import { grantOn, readBody, type DesignRouteContext } from './context';

// The stored tab as getTab answers it.
type StoredTab = NonNullable<Awaited<ReturnType<typeof getTab>>>;

type Put = TabPut<DesignRouteContext, TabSaveDesign, Tab, StoredTab>;

const tabPut: Put = createTabPut<DesignRouteContext, TabSaveDesign, Tab, StoredTab>()({
  idKey: 'designId',
  tokenMessage: (designId, tabId) =>
    `Agents and scripts write tabs with changesets: POST /api/designs/${designId}/tabs/${tabId}/changesets`,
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
  confine: async ({ ctx, tabId, owner, stored }, body) => {
    keepStoredNames(body, stored);
    // Nor an instance of a main its tab did not already use (docs/specs/009-elements/components.md "Reads"):
    // placing one would make the main its tab's, and so served to it.
    body.elements = await withoutForeignInstances(ctx.env, tabId, body.elements);
    return withoutForeignPictures(body, {
      stored,
      ownersOf: (ids) => imageOwners(ctx.env, ids),
      writer: () => mediaOwner(owner),
      teams: ctx.teams ?? null,
    });
  },
  keepNewer: null,
  // Remembered per isolate for a minute (accounts/profiles.ts), so a run of autosaves asks once.
  writerOf: (env, owner) => getParticipant(env, owner),
  asksWriterFirst: true,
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
    // Never an API token's save.
    push: (ctx, { item, ...news }) =>
      ctx.token ? null : pushNewComments(ctx.env, { ...news, design: pushItemOf(item) }),
  },
  forReader: elementsForReader,
});

export const refuseTokenTabPut: Put['refuseTokenTabPut'] = tabPut.refuseTokenTabPut;
export const handleTabPut: Put['handleTabPut'] = tabPut.handleTabPut;
export const writeTabSave: Put['writeTabSave'] = tabPut.writeTabSave;

// A tab-scoped save's elements without the instances of mains its tab does not use (`component_refs`): the main
// another tab draws, one only the library holds, or one another design holds that this one does not. The refs of a
// new main the writer made are its tab's from the make (component-routes.ts), so its own instances stay. No read when
// the save holds no instance.
async function withoutForeignInstances(
  env: DesignRouteContext['env'],
  tabId: string,
  elements: Tab['elements'],
): Promise<Tab['elements']> {
  const named = componentRefIds(elements);
  if (named.length === 0) return elements;
  const used = await componentIdsUsedBy(env, tabId, named);
  if (used.size === named.length) return elements;
  const kept = elements.filter((el) => !isInstance(el) || used.has(el.componentId));
  console.warn('[tab-save] scoped-foreign-instances-dropped', {
    tabId,
    dropped: elements.length - kept.length,
  });
  return kept;
}
