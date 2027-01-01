import type { AgentCommentStamp } from '@liveworkspace/index-app';
import { restoreHiddenPeople } from '@liveworkspace/api-kit/hidden-people';
import { capStoredName } from '@liveworkspace/api-kit/stored-name';
import {
  createChangesetSubmit,
  type SubmitArgs as SharedArgs,
} from '@liveworkspace/api-core/changesets/submit';
import type { EditRejection, LintReport } from '@livedesign/api-schema';
import { lintFooterPart } from '@livedesign/page-lint';
import {
  migrateIncomingTab,
  type DesignComponent,
  type Element,
  type Finish,
  type Tab,
} from '@livedesign/design';
import {
  applyEditOperations,
  applyReplace,
  formatResultFooter,
  formatResultLines,
  operationsNeedComponents,
  type ApplySuccess,
} from '@livedesign/edit-operations';
import { rewriteCommentAuthors } from '../comments';
import { lastChangesetRev, type ChangesetRecord } from '../db';
import { readComponents } from '../db/components';
import { readRoomSelections, relayPages } from '../room-client';
import type { DesignDTO, DesignEnv } from '../types';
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

type SubmitArgs = SharedArgs<DesignEnv, 'design', DesignDTO, ChangesetBody, FrontDoor> & {
  // The caller's grant is confined to this tab (docs/specs/013-workspace/tab-scoped-share-links.md): the library it
  // places and detaches from, and names in a refusal, is the mains its tab already uses.
  tabScoped?: boolean;
  // The author's teams, as their token names them: a tab-scoped grant places its author's own pictures.
  teams: readonly GalleryTeamClaim[] | null;
};

type Lint = { lint: LintReport | null };

export const { submitChangeset, writtenFooter } = createChangesetSubmit<
  DesignEnv,
  'design',
  DesignDTO,
  Element,
  Tab,
  ChangesetBody,
  FrontDoor,
  SubmitArgs,
  ApplySuccess,
  EditRejection,
  Finish,
  DesignComponent[] | null,
  ReturnType<typeof pagesRoomOps>[number],
  ChangesetRecord,
  Lint
>({
  noun: 'design',
  tabsOf: (design) => design.tabs,
  readStoredTab,
  lastChangesetRev: (...args) => lastChangesetRev(...args),
  readSelections: (...args) => readRoomSelections(...args),
  checkBase,
  engineRefusal,
  formatResultLines,
  footer: (parts, { lint }) => formatResultFooter({ ...parts, lint: lintFooterPart(lint) }),
  writeChangeset,
  after: afterChangeset,
  prepare: (args) => componentsFor(args.env, args.request, args.tabScoped ? args.tabId : null),
  mayNotCreateTab: () => false,
  newTabRefusal: () => null,
  storedTabRefusal: () => null,
  applyReplace: (stored, body, options) => applyReplace(stored, body.replace, options),
  applyEdit: (stored, body, options, components) =>
    applyEditOperations(stored, body.operations, {
      ...options,
      ...(components ? { components } : {}),
    }),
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
    relay: (args, ops) => relayPages(args.env, args.design.id, ops, '[changeset]'),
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

// The design's mains, read only when an operation places or detaches a component instance
// (docs/specs/024-agents/edit-operations.md "Components"); every other changeset costs no extra read.
// A tab-scoped caller reads only the mains its tab uses, as GET /components answers it: the whole library would name
// (in a refusal's hint) and draw (by a placed and detached instance) the mains of tabs it cannot read.
function componentsFor(
  env: DesignEnv,
  request: { body: ChangesetBody },
  scope: string | null,
): Promise<DesignComponent[] | null> {
  const body = request.body;
  if (body.kind === 'replace' || !operationsNeedComponents(body.operations))
    return Promise.resolve(null);
  return readComponents(env, scope === null ? {} : { tabIds: [scope] });
}
