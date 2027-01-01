import type { AgentCommentStamp } from '@liveworkspace/index-app';
import { restoreHiddenPeople } from '@liveworkspace/api-kit/hidden-people';
import { capStoredName } from '@liveworkspace/api-kit/stored-name';
import {
  createChangesetSubmit,
  type SubmitArgs as SharedArgs,
} from '@liveworkspace/api-core/changesets/submit';
import type { EditRejection, LintReport } from '@livediagram/api-schema';
import { lintFooterPart } from '@livediagram/diagram-lint';
import {
  migrateIncomingTab,
  preferNewerQaAll,
  type Element,
  type Finish,
  type Tab,
} from '@livediagram/document';
import {
  applyEditOperations,
  applyReplace,
  applyTabStyle,
  formatResultFooter,
  formatResultLines,
  type ApplySuccess,
} from '@livediagram/edit-operations';
import { rewriteCommentAuthors } from '../comments';
import { lastChangesetRev, type ChangesetRecord } from '../db';
import { readRoomSelections } from '../room-client';
import type { DocumentDTO, DocumentEnv } from '../types';
import { afterChangeset } from './after';
import type { FrontDoor } from './front-door';
import { lintResult } from './lint';
import { checkBase } from './plans';
import { engineRefusal, type ChangesetBody } from './request';
import type { GalleryTeamClaim } from '@liveworkspace/media';
import { scopedPictureRefusal } from './scoped-pictures';
import { readStoredTab, type StoredTab } from './stored-tab';
import { writeChangeset, type Author } from './write';

// The changeset pipeline (docs/specs/024-agents/agent-changesets.md "The write path"; blueprint "The pipeline").

export { SUBMIT_ATTEMPTS, type SubmitResult } from '@liveworkspace/api-core/changesets/submit';

type SubmitArgs = SharedArgs<DocumentEnv, 'document', DocumentDTO, ChangesetBody, FrontDoor> & {
  // The agent's name for the record (CS49); null for a person.
  agentName?: string | null;
  // A tab-scoped grant's: it places only its own tab's pictures (scoped-pictures.ts).
  tabScoped?: boolean;
  // The author's teams, as their token names them: a tab-scoped grant places its author's own pictures.
  teams: readonly GalleryTeamClaim[] | null;
  // False for a tab-scoped grant, which writes its own tab and never makes one
  // (docs/specs/013-workspace/tab-scoped-share-links.md): its tab gone, a `replace` reads as missing.
  mayCreateTab?: boolean;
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
  never,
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
  mayNotCreateTab: (args) => args.mayCreateTab === false,
  newTabRefusal: () => null,
  storedTabRefusal: () => null,
  applyReplace: (stored, body, options) =>
    applyReplace(stored, body.replace, {
      ...options,
      ...(body.font ? { font: body.font } : {}),
      ...(body.sources !== undefined ? { sources: body.sources } : {}),
    }),
  applyEdit: (stored, body, options) =>
    body.kind === 'style'
      ? applyTabStyle(stored, body.style, { log: options.log })
      : applyEditOperations(stored, body.operations, options),
  compiledRefusal: async (args, stored, compiled) =>
    args.tabScoped && stored
      ? scopedPictureRefusal(args.env, args.author.id, args.teams, stored.tab, compiled.tab)
      : null,
  withServerRules,
  finishTab: null,
  lint: (tab, args, stored, where) => ({
    lint: lintResult(tab, where, priorOf(args.request.body, stored)),
  }),
  noLint: { lint: null },
  // What a replace drew other than as asked, said back (agent-changesets.md "A replace says what it drew").
  answerFields: ({ notes }) => (notes?.length ? { notes } : {}),
  writeFields: (args) => ({ agentName: args.agentName ?? null }),
  fields: null,
});

// The rules every tab write meets (CS30): migrated elements, a created tab's name capped, Q&A
// notes kept at their newest, new comments credited to the author whatever the body claimed.
function withServerRules(
  tab: Tab,
  stored: StoredTab | null,
  author: Author,
  agent: AgentCommentStamp | null = null,
): Tab {
  // Every id a Viewer's copy had hidden, put back from the stored tab (share-roles.md "Ids a Viewer sees").
  const migrated = restoreHiddenPeople(migrateIncomingTab(tab) as Tab, stored?.tab ?? null);
  const previous = stored?.tab.elements ?? [];
  const elements = rewriteCommentAuthors(
    stored ? preferNewerQaAll(previous, migrated.elements) : migrated.elements,
    previous,
    { id: author.id, name: author.name, color: author.color, agent },
  );
  const name = stored ? stored.tab.name : capStoredName(migrated.name, null, 'tab');
  return { ...migrated, name, elements };
}

// What a changeset's lint judges its colours against (lint.ts): a replace landing a template is the template's own.
function priorOf(
  body: ChangesetBody,
  stored: StoredTab | null,
): StoredTab['tab'] | 'template' | null {
  if (body.kind === 'replace' && 'template' in body.replace) return 'template';
  return stored?.tab ?? null;
}
