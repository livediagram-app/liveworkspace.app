// PUT /api/sites/<id>/tabs/<tabId>: the editor's whole-tab autosave and nothing else's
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
} from '@livesites/api-schema';
import {
  componentRefIds,
  isInstance,
  isValidTab,
  mergeSaveOverStored,
  migrateIncomingTab,
  type Tab,
} from '@livesites/design';
import { stampContactChoosers } from '@livesites/design/site';
import { mergeChangesetsIntoSave } from '../changesets/plans';
import { elementsForReader, newCommentsBy, rewriteCommentAuthors } from '../comments';
import { changesetMergePages, getTab, isTabRevStale, upsertTabAtRev } from '../db';
import { componentIdsUsedBy } from '../db/components';
import { imageOwners } from '../db/image-grants';
import type { TabSaveSite } from '../db/tab-save-site';
import { emailComments } from '../email/comment-emails';
import { indexAppClient } from '../index-service';
import { MAX_TAB_BYTES, bodyExceedsCap, storeTab } from '../limits';
import { mediaOwner } from '../media';
import { getParticipant } from '../accounts/profiles';
import { pushItemOf, pushNewComments } from '../accounts/push';
import { badRequest, conflict, json, notFound, payloadTooLarge } from '../responses';
import { applyRoomLedger, fetchRoomLedger, relayTabSaved } from '../room-client';
import { grantOn, readBody, type SiteRouteContext } from './context';

// The stored tab as getTab answers it.
type StoredTab = NonNullable<Awaited<ReturnType<typeof getTab>>>;

type Put = TabPut<SiteRouteContext, TabSaveSite, Tab, StoredTab>;

const tabPut: Put = createTabPut<SiteRouteContext, TabSaveSite, Tab, StoredTab>()({
  idKey: 'siteId',
  tokenMessage: (siteId, tabId) =>
    `Agents and scripts change a site by its pages and sections, never a whole tab: change_site, livesites site change, or POST /api/sites/${siteId}/tabs/${tabId}/site`,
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
  // Who chose each Contact form's plan is the server's to say (section-library.md "Who chose the plan"): kept from
  // the stored site for the same plan, else this writer, never what the save claims.
  lock: ({ owner, stored }, tab) => {
    const site = stampContactChoosers(tab.site, stored?.site, owner);
    return site ? { ...tab, site } : tab;
  },
  write: ({ ctx, item, owner, stored }, tab, { orderIndex, expected, connection }) =>
    upsertTabAtRev(ctx.env, item.id, tab, orderIndex, expected, { by: owner, stored }, connection),
  storeTab,
  isStale: (err) => isTabRevStale(err),
  saysWhoMadeTab: true,
  written: null,
  indexApp: indexAppClient,
  tellRoom: (...args) => relayTabSaved(...args),
  comments: {
    newBy: newCommentsBy,
    email: (env, { tabId, elements, ...mail }) =>
      emailComments(env, { ...mail, at: { tabId, elements } }),
    // Never an API token's save.
    push: (ctx, { item, ...news }) =>
      ctx.token ? null : pushNewComments(ctx.env, { ...news, site: pushItemOf(item) }),
  },
  forReader: elementsForReader,
});

export const refuseTokenTabPut: Put['refuseTokenTabPut'] = tabPut.refuseTokenTabPut;
export const handleTabPut: Put['handleTabPut'] = tabPut.handleTabPut;
export const writeTabSave: Put['writeTabSave'] = tabPut.writeTabSave;

// A tab-scoped save's elements without the instances of mains its tab does not use (`component_refs`): the main
// another tab draws, one only the library holds, or one another site holds that this one does not. The refs of a
// new main the writer made are its tab's from the make (component-routes.ts), so its own instances stay. No read when
// the save holds no instance.
async function withoutForeignInstances(
  env: SiteRouteContext['env'],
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
