import type { AgentCommentStamp } from '@liveworkspace/index-app';
import { restoreHiddenPeople } from '@liveworkspace/api-kit/hidden-people';
import { capStoredName } from '@liveworkspace/api-kit/stored-name';
import {
  createChangesetSubmit,
  type SubmitArgs as SharedArgs,
} from '@liveworkspace/api-core/changesets/submit';
import type { EditRejection } from '@livehuddle/api-schema';
import { migrateIncomingTab, type Element, type Finish, type Tab } from '@livehuddle/document';
import {
  applyEditOperations,
  applyReplace,
  formatResultFooter,
  formatResultLines,
  type ApplySuccess,
} from '@livehuddle/edit-operations';
import { rewriteCommentAuthors } from '../comments';
import { lastChangesetRev, type ChangesetRecord } from '../db';
import { readRoomSelections } from '../room-client';
import type { DocumentDTO, DocumentEnv } from '../types';
import { afterChangeset } from './after';
import type { FrontDoor } from './front-door';
import { checkBase } from './plans';
import { engineRefusal, type ChangesetBody } from './request';
import type { GalleryTeamClaim } from '@liveworkspace/media';
import { scopedPictureRefusal } from './scoped-pictures';
import { readStoredTab, type StoredTab } from './stored-tab';
import { writeChangeset, type Author } from './write';

// The changeset pipeline (docs/specs/024-agents/agent-changesets.md "The write path"; blueprint "The pipeline").

export { SUBMIT_ATTEMPTS, type SubmitResult } from '@liveworkspace/api-core/changesets/submit';

type SubmitArgs = SharedArgs<DocumentEnv, 'document', DocumentDTO, ChangesetBody, FrontDoor> & {
  // A tab-scoped grant's: it places only its own tab's pictures (scoped-pictures.ts).
  tabScoped?: boolean;
  // The author's teams, as their token names them: a tab-scoped grant places its author's own pictures.
  teams: readonly GalleryTeamClaim[] | null;
};

type Lint = { lint: null };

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
  footer: (parts) => formatResultFooter(parts),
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
  // The diagram lint left livehuddle (docs/specs/002-project-scope/not-in-livehuddle.md "The element engine", part 5,
  // D32): an answer's `lint` is always null.
  lint: () => ({ lint: null }),
  noLint: { lint: null },
  answerFields: () => ({}),
  writeFields: () => ({}),
  fields: null,
});

// The rules every tab write meets (CS30): migrated elements, a created tab's name capped, new comments credited to
// the author whatever the body claimed.
function withServerRules(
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
  });
  const name = stored ? stored.tab.name : capStoredName(migrated.name, null, 'tab');
  return { ...migrated, name, elements };
}
