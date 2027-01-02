// PUT /api/projects/<id>/tabs/<tabId>: the editor's whole-tab autosave and nothing else's
// (docs/specs/024-agents/agent-changesets.md "Whole-tab saves and tab renames"; blueprint "The tab PUT"). The pipeline
// and its order are @liveworkspace/api-core's (routes/tab-put.ts); this binds it to this app's tabs, store and room,
// and says what is its own at each step.

import { createTabPut } from '@liveworkspace/api-core/routes/tab-put';
import {
  CHANGESET_MERGE_WINDOW_MS,
  CHANGESET_SEEN_HEADER,
  TAB_SAVE_CAS_ATTEMPTS,
  parseChangesetSeen,
} from '@liveplanner/api-schema';
import { isPlanTabKind, isValidTab, migrateIncomingTab, type Tab } from '@liveplanner/project';
import { mergeChangesetsIntoSave } from '../changesets/plans';
import {
  elementsForReader,
  newCommentsBy,
  rewriteCommentAuthors,
  withoutNewElementComments,
} from '../comments';
import { changesetMergePages, getTab, isTabRevStale, upsertTabAtRev } from '../db';
import type { TabSaveProject } from '../db/tab-save-project';
import { emailComments } from '../email/comment-emails';
import { keepFormRounds } from '../forms/form-rounds';
import { indexAppClient } from '../index-service';
import { MAX_TAB_BYTES, bodyExceedsCap, storeTab } from '../limits';
import { getParticipant } from '../person/profiles';
import { pushItemOf, pushNewComments } from '../person/push';
import { badRequest, conflict, json, notFound, payloadTooLarge } from '../responses';
import { applyRoomLedger, fetchRoomLedger, relayTabSaved } from '../room-client';
import { withoutTabImageIds } from '../tab-image-ids';
import { keepStoredStructure } from '../tab-structure';
import { grantOn, readBody, type PlanRouteContext } from './context';
import { foreignTabImages } from './scoped-images';

// The stored tab as getTab answers it.
type StoredTab = NonNullable<Awaited<ReturnType<typeof getTab>>>;

export const { refuseTokenTabPut, handleTabPut, writeTabSave } = createTabPut<
  PlanRouteContext,
  TabSaveProject,
  Tab,
  StoredTab
>()({
  idKey: 'projectId',
  tokenMessage: (projectId, tabId) =>
    `Agents and scripts write tabs with changesets: POST /api/projects/${projectId}/tabs/${tabId}/changesets`,
  responses: { json, badRequest, notFound, conflict, payloadTooLarge },
  grantOn,
  readBody,
  migrate: (body) => migrateIncomingTab(body) as Tab,
  isValidTab,
  tooLarge: (request, tab) => bodyExceedsCap(request, tab, MAX_TAB_BYTES),
  // A connected tab is an empty tab: a Board, Sheet, Dashboard or Form tab never takes one.
  mayConnect: (tab) => !isPlanTabKind(tab.kind),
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
  changes: null,
  place: null,
  keepFields: () => undefined,
  // A link to one tab saves its content, never its structure: the stored name, Plan elements and form targets
  // stay as they are while the rest of the save lands (docs/specs/013-workspace/tab-scoped-share-links.md).
  confine: async ({ ctx, item, tabId, owner, scope, stored }, body) => {
    const kept = keepStoredStructure(body, stored, scope);
    if (kept !== body) console.info('[tabs] tab.structure.kept', { projectId: item.id, tabId });
    // Nor does it name a picture beyond its tab (docs/specs/030-forms/forms.md "A tab-scoped Editor's pictures"):
    // the plan would then serve it to the link. Such a picture is taken out; the rest of the save lands.
    const foreign = await foreignTabImages(
      ctx.env,
      item.id,
      scope,
      { id: owner, teams: ctx.teams ?? null },
      stored,
      kept,
    );
    return withoutTabImageIds(kept, foreign);
  },
  // A form's rounds are the server's: a save from an undo, an older tab or a peer's stale copy keeps them as stored
  // (docs/specs/030-forms/forms.md "What else meets rounds").
  keepNewer: async ({ ctx, item, tabId, stored }, body) => {
    if (body.form && stored?.form) {
      const where = { projectId: item.id, tabId };
      body.form = await keepFormRounds(ctx.env, where, stored.form, body.form);
    }
  },
  // The project's own row already carries its owner's profile: reused when the writer IS the owner, the common autosave.
  writerOf: async (env, owner, project) =>
    owner === project.ownerId && project.ownerName !== null
      ? { id: owner, name: project.ownerName, color: project.ownerColor ?? '#0ea5e9' }
      : getParticipant(env, owner),
  asksWriterFirst: false,
  // An element's own thread takes no new comment (docs/specs/026-plan/plan-mode.md "No comment thread on any canvas
  // element"): stripped before the authors are set, whoever saves.
  sign: ({ elements, stored, owner, writer, ledger }) =>
    rewriteCommentAuthors(
      withoutNewElementComments(elements, stored),
      stored,
      writer ?? { id: owner, name: null, color: null },
      ledger.commentAuthors,
    ),
  lock: null,
  write: ({ ctx, item }, tab, { orderIndex, expected, connection }) =>
    upsertTabAtRev(ctx.env, item.id, tab, orderIndex, expected, connection),
  storeTab,
  isStale: (err) => isTabRevStale(err),
  saysWhoMadeTab: false,
  written: null,
  indexApp: indexAppClient,
  tellRoom: (...args) => relayTabSaved(...args),
  comments: {
    newBy: newCommentsBy,
    email: (env, { tabId: _tab, elements: _elements, ...mail }) => emailComments(env, mail),
    // Never an API token's save.
    push: (ctx, { item, ...news }) =>
      ctx.token ? null : pushNewComments(ctx.env, { ...news, plan: pushItemOf(item) }),
  },
  forReader: elementsForReader,
});
