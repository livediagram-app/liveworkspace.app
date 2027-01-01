import type { AgentCommentStamp } from '@liveworkspace/index-app';
import { restoreHiddenPeople } from '@liveworkspace/api-kit/hidden-people';
import { capStoredName } from '@liveworkspace/api-kit/stored-name';
import {
  createChangesetSubmit,
  type SubmitArgs as SharedArgs,
} from '@liveworkspace/api-core/changesets/submit';
import type { EditRejection, LintReport } from '@livedocuments/api-schema';
import { lintFooterPart } from '@livedocuments/diagram-lint';
import { migrateIncomingTab, type Element, type Finish, type Tab } from '@livedocuments/document';
import {
  applyEditOperations,
  applyReplace,
  formatResultFooter,
  formatResultLines,
  type ApplySuccess,
} from '@livedocuments/edit-operations';
import { rewriteCommentAuthors } from '../comments';
import { lastChangesetRev, type ChangesetRecord } from '../db';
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
  newTabRefusal: () => null,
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
  // Every id a Viewer's copy had hidden, put back from the stored tab (share-roles.md "Ids a Viewer sees").
  const migrated = restoreHiddenPeople(migrateIncomingTab(tab) as Tab, stored?.tab ?? null);
  const previous = stored?.tab.elements ?? [];
  const elements = rewriteCommentAuthors(migrated.elements, previous, {
    id: author.id,
    name: author.name,
    color: author.color,
    agent,
    createdAt: 0,
  });
  const name = stored ? stored.tab.name : capStoredName(migrated.name, null, 'tab');
  return { ...migrated, name, elements };
}
