import type { AgentCommentStamp } from '@liveworkspace/index-app';
import { restoreHiddenPeople } from '@liveworkspace/api-kit/hidden-people';
import { capStoredName } from '@liveworkspace/api-kit/stored-name';
import { changesetLog } from '@liveworkspace/api-kit/changeset-log';
import {
  createChangesetSubmit,
  type SubmitArgs as SharedArgs,
} from '@liveworkspace/api-core/changesets/submit';
import type { EditRejection } from '@liveplanner/api-schema';
import {
  migrateIncomingTab,
  tabKindOf,
  type Element,
  type Finish,
  type Tab,
} from '@liveplanner/project';
import {
  applyEditOperations,
  applyReplace,
  formatResultFooter,
  formatResultLines,
  type ApplySuccess,
} from '@liveplanner/edit-operations';
import { rewriteCommentAuthors, withoutNewElementComments } from '../comments';
import { lastChangesetRev, type ChangesetRecord } from '../db';
import { structureChange, structureRefusal } from '../tab-structure';
import { readRoomSelections } from '../room-client';
import type { ProjectDTO, PlanEnv } from '../types';
import { afterChangeset } from './after';
import type { FrontDoor } from './front-door';
import { checkBase } from './plans';
import { engineRefusal, type ChangesetBody } from './request';
import { unboundSheetFrameIssue } from './sheet-frames';
import { readStoredTab, type StoredTab } from './stored-tab';
import { applyStyle } from './style';
import { makeTemplateSheets } from './template-sheets';
import { writeChangeset, type Author } from './write';

// The changeset pipeline (docs/specs/024-agents/agent-changesets.md "The write path"; blueprint "The pipeline").

export { SUBMIT_ATTEMPTS, type SubmitResult } from '@liveworkspace/api-core/changesets/submit';

type SubmitArgs = SharedArgs<PlanEnv, 'project', ProjectDTO, ChangesetBody, FrontDoor> & {
  // The one tab a tab-scoped grant reaches: its structure stays as stored (tab-structure.ts).
  scope?: string | null;
};

export const { submitChangeset, writtenFooter } = createChangesetSubmit<
  PlanEnv,
  'project',
  ProjectDTO,
  Element,
  Tab,
  ChangesetBody,
  FrontDoor,
  SubmitArgs,
  ApplySuccess,
  EditRejection,
  Finish,
  never,
  never,
  ChangesetRecord,
  object
>({
  noun: 'project',
  tabsOf: (project) => project.tabs,
  readStoredTab,
  lastChangesetRev: (...args) => lastChangesetRev(...args),
  readSelections: (...args) => readRoomSelections(...args),
  checkBase,
  engineRefusal,
  formatResultLines,
  footer: (parts) => formatResultFooter(parts),
  writeChangeset,
  after: afterChangeset,
  prepare: null,
  // Only a replace makes a missing tab, and never a tab-scoped grant's: its tab gone reads as missing, so a replace
  // cannot bring it back under a name of the caller's choosing (docs/specs/013-workspace/tab-scoped-share-links.md).
  mayNotCreateTab: (args) => Boolean(args.scope),
  newTabRefusal: () => null,
  storedTabRefusal: (stored, where) => {
    // A Session tab is run in the editor (docs/specs/026-plan/session-tabs.md "Agents and export"): its queue is the
    // plan's cards, changed through the card tools, and nothing an agent draws on it would show.
    if (tabKindOf(stored.tab) !== 'session') return null;
    changesetLog('info', '[changeset] session-tab', where);
    return invalid(
      'A Session tab is run in the editor: change its cards with the card tools instead.',
    );
  },
  applyReplace: (stored, body, options) =>
    applyReplace(stored, body.replace, {
      ...options,
      ...(body.tabKind ? { kind: body.tabKind } : {}),
    }),
  applyEdit: (stored, body, options) =>
    body.kind === 'style'
      ? applyStyle(stored, body.style)
      : applyEditOperations(stored, body.operations, options),
  compiledRefusal: async (args, stored, compiled, where) => {
    // A Sheet always names a sheet the plan holds (sheet-store.md "A Sheet element always names its sheet").
    const unbound = await unboundSheetFrameIssue(
      args.env,
      args.project.id,
      compiled.tab.elements,
      stored?.tab.elements ?? [],
    );
    if (unbound) {
      changesetLog('info', '[changeset] unbound-sheet', where);
      return invalid(unbound);
    }
    if (!args.scope) return null;
    const why = structureChange(stored ? stored.tab : null, compiled.tab, args.scope);
    return why ? structureRefusal(why, where) : null;
  },
  withServerRules,
  finishTab: async (args, ruled) =>
    // A template's Sheets a replace lands (sheet-store.md "Template starts"), made before the tab is written.
    args.request.body.kind === 'replace'
      ? makeTemplateSheets(args.env, args.project.id, ruled, {
          id: args.author.id ?? '',
          name: args.author.name,
          color: args.author.color,
        })
      : ruled,
  lint: () => ({}),
  noLint: {},
  answerFields: () => ({}),
  writeFields: () => ({}),
  fields: null,
});

// The rules every tab write meets (CS30): migrated elements, a created tab's name capped, new
// comments credited to the author whatever the body claimed.
function withServerRules(
  tab: Tab,
  stored: StoredTab | null,
  author: Author,
  agent: AgentCommentStamp | null = null,
): Tab {
  // Every id a Viewer's copy had hidden, put back from the stored tab (share-roles.md "Ids a Viewer sees").
  const migrated = restoreHiddenPeople(migrateIncomingTab(tab) as Tab, stored?.tab ?? null);
  const previous = stored?.tab.elements ?? [];
  // An element's own thread takes no new comment (docs/specs/026-plan/plan-mode.md "No comment thread on any canvas
  // element"): stripped before the authors are set.
  const elements = rewriteCommentAuthors(
    withoutNewElementComments(migrated.elements, previous),
    previous,
    { id: author.id, name: author.name, color: author.color, agent },
  );
  const name = stored ? stored.tab.name : capStoredName(migrated.name, null, 'tab');
  return { ...migrated, name, elements };
}

function invalid(message: string) {
  return { status: 422, body: { error: 'invalid_value', message } };
}
