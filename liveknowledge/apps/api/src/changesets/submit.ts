import type { AgentCommentStamp } from '@liveworkspace/index-app';
import { restoreHiddenPeople } from '@liveworkspace/api-kit/hidden-people';
import { capStoredName } from '@liveworkspace/api-kit/stored-name';
import { changesetLog } from '@liveworkspace/api-kit/changeset-log';
import {
  createChangesetSubmit,
  type SubmitArgs as SharedArgs,
} from '@liveworkspace/api-core/changesets/submit';
import type { EditRejection, LintReport } from '@liveknowledge/api-schema';
import { lintFooterPart } from '@liveknowledge/diagram-lint';
import {
  migrateIncomingTab,
  pageCount,
  withNameFromTitle,
  withWaiting,
  type Element,
  type Finish,
  type Tab,
} from '@liveknowledge/document';
import {
  applyEditOperations,
  applyReplace,
  formatResultFooter,
  formatResultLines,
  type ApplySuccess,
} from '@liveknowledge/edit-operations';
import { rewriteCommentAuthors } from '../comments';
import { lastChangesetRev, type ChangesetRecord } from '../db';
import { knowledgePagesMax } from '../knowledge/tier-limits';
import { restoreKnowledgePeople } from '../knowledge/viewer-people';
import { readRoomSelections, relayPages, withArticleWriter } from '../room-client';
import type { DocumentDTO, DocumentEnv } from '../types';
import { afterChangeset } from './after';
import type { FrontDoor } from './front-door';
import { lintResult } from './lint';
import { checkBase } from './plans';
import { engineRefusal, type ChangesetBody } from './request';
import type { GalleryTeamClaim } from '@liveworkspace/media';
import { scopedPictureRefusal } from './scoped-pictures';
import { readStoredTab, type StoredTab } from './stored-tab';
import { pagesRoomOps, TEMPLATE_TAB_FIELDS, writeTabAtRev } from './tab-fields';
import { writeChangeset, type Author } from './write';

// The changeset pipeline (docs/specs/024-agents/agent-changesets.md "The write path"; blueprint "The pipeline").

export { SUBMIT_ATTEMPTS, type SubmitResult } from '@liveworkspace/api-core/changesets/submit';

type SubmitArgs = SharedArgs<DocumentEnv, 'document', DocumentDTO, ChangesetBody, FrontDoor> & {
  // A tab-scoped grant's: it places only its own tab's pictures (scoped-pictures.ts).
  tabScoped?: boolean;
  // The author's teams, as their token names them: a tab-scoped grant places its author's own pictures.
  teams: readonly GalleryTeamClaim[] | null;
};

type Lint = { lint: LintReport | null };

export const { submitChangeset, writtenFooter } = createChangesetSubmit<
  DocumentEnv,
  'document',
  DocumentDTO,
  Element,
  Tab,
  ChangesetBody,
  FrontDoor,
  SubmitArgs,
  ApplySuccess,
  EditRejection,
  Finish,
  never,
  ReturnType<typeof pagesRoomOps>[number],
  ChangesetRecord,
  Lint
>({
  noun: 'document',
  tabsOf: (document) => document.tabs,
  readStoredTab,
  lastChangesetRev: (...args) => lastChangesetRev(...args),
  readSelections: (...args) => readRoomSelections(...args),
  checkBase,
  engineRefusal,
  formatResultLines,
  footer: (parts, { lint }) => formatResultFooter({ ...parts, lint: lintFooterPart(lint) }),
  writeChangeset,
  after: afterChangeset,
  prepare: null,
  mayNotCreateTab: () => false,
  newTabRefusal: (args, where) => {
    // A changeset that makes a page meets the page limit (docs/specs/030-knowledgebase/blueprints/page-tree.md "The
    // room's check"); it is made at the top level, so no depth is at stake.
    const max = knowledgePagesMax();
    if (pageCount(args.document.tabs) < max) return null;
    changesetLog('info', '[changeset] page-limit', where);
    return {
      status: 409,
      body: { error: 'page_limit', message: `a knowledgebase holds at most ${max} pages` },
    };
  },
  storedTabRefusal: () => null,
  applyReplace: (stored, body, options) => applyReplace(stored, body.replace, options),
  applyEdit: (stored, body, options) => applyEditOperations(stored, body.operations, options),
  compiledRefusal: async (args, stored, compiled) =>
    args.tabScoped && stored
      ? scopedPictureRefusal(args.env, args.author.id, args.teams, stored.tab, compiled.tab)
      : null,
  withServerRules,
  finishTab: null,
  lint: (tab, _args, _stored, where) => ({ lint: lintResult(tab, where) }),
  noLint: { lint: null },
  answerFields: () => ({}),
  writeFields: () => ({}),
  fields: {
    // A template on a tab that exists brings its pages, writing and look with its elements (docs/specs/024-agents/
    // edit-operations.md "replace"): an open editor hears them as it hears an agent's page change.
    opsOf: ({ request: { body } }, stored, next) =>
      body.kind === 'replace' && 'template' in body.replace
        ? pagesRoomOps(stored, next, TEMPLATE_TAB_FIELDS)
        : [],
    write: writeTabAtRev,
    relay: (args, ops) =>
      // An agent's article ops name it, so its paragraphs take the margin bar (peer-activity.md "Off the canvas").
      relayPages(
        args.env,
        args.document.id,
        args.tokenId ? withArticleWriter(ops, args.author) : ops,
        '[changeset]',
      ),
  },
});

// The rules every tab write meets (CS30): migrated elements, a created tab's name capped, new comments credited to the author whatever the body claimed.
export function withServerRules(
  tab: Tab,
  stored: StoredTab | null,
  author: Author,
  agent: AgentCommentStamp | null = null,
): Tab {
  // Every id a Viewer's copy had hidden, put back from the stored tab (share-roles.md "Ids a Viewer sees"), the page's
  // own people (its owner, verifier and approval) included.
  const migrated = restoreKnowledgePeople(
    restoreHiddenPeople(migrateIncomingTab(tab) as Tab, stored?.tab ?? null),
    stored?.tab ?? null,
  );
  const previous = stored?.tab.elements ?? [];
  const elements = rewriteCommentAuthors(migrated.elements, previous, {
    id: author.id,
    name: author.name,
    color: author.color,
    agent,
    createdAt: 0,
  });
  // An existing page keeps its name unless its Title changed, which it follows (docs/specs/030-knowledgebase/
  // knowledgebases-and-pages.md "Name"): an agent's write_page that retitles a page renames it.
  const next = withWaiting(
    {
      ...migrated,
      name: stored ? stored.tab.name : capStoredName(migrated.name, null, 'tab'),
      elements,
    },
    stored?.tab ?? null,
    agent ? null : author.id,
  );
  return stored ? withNameFromTitle(stored.tab, next) : next;
}
