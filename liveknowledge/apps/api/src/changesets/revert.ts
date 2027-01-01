import {
  createChangesetRevert,
  type RevertArgs as SharedArgs,
} from '@liveworkspace/api-core/changesets/revert';
import type { LintReport } from '@liveknowledge/api-schema';
import type { Element, Tab } from '@liveknowledge/document';
import { formatResultLines } from '@liveknowledge/edit-operations';
import { getChangesetPart, lastChangesetRev, type ChangesetRecord } from '../db';
import { readRoomSelections } from '../room-client';
import type { DocumentDTO, DocumentEnv } from '../types';
import { afterChangeset } from './after';
import type { FrontDoor } from './front-door';
import { lintResult } from './lint';
import { planRevert } from './plans';
import type { GalleryTeamClaim } from '@liveworkspace/media';
import { scopedPictureRefusal } from './scoped-pictures';
import { readStoredTab } from './stored-tab';
import { writtenFooter } from './submit';
import { writeChangeset } from './write';

// A revert (docs/specs/024-agents/agent-changesets.md "Revert"): anyone with edit access to the tab may; a person's is
// never held, a token's is.

type RevertArgs = SharedArgs<DocumentEnv, 'document', DocumentDTO, ChangesetRecord, FrontDoor> & {
  // A tab-scoped grant's: it places only its own tab's pictures (scoped-pictures.ts).
  tabScoped?: boolean;
  // The author's teams, as their token names them: a tab-scoped grant places its author's own pictures.
  teams: readonly GalleryTeamClaim[] | null;
};

export const revertChangeset = createChangesetRevert<
  DocumentEnv,
  'document',
  DocumentDTO,
  Element,
  Tab,
  ChangesetRecord,
  FrontDoor,
  RevertArgs,
  { lint: LintReport | null }
>({
  noun: 'document',
  getChangesetPart: (...args) => getChangesetPart(...args),
  readStoredTab,
  lastChangesetRev: (...args) => lastChangesetRev(...args),
  planRevert,
  readSelections: (...args) => readRoomSelections(...args),
  writeChangeset: writeChangeset,
  after: afterChangeset,
  textFor: (written, documentId, lint) =>
    [...formatResultLines([]), writtenFooter(written, documentId, lint)].join('\n'),
  confinedRefusal: async (args, stored, next) =>
    args.tabScoped
      ? scopedPictureRefusal(args.env, args.author.id, args.teams, stored.tab, next)
      : null,
  lint: (tab, _stored, where) => ({ lint: lintResult(tab, where) }),
  noLint: { lint: null },
  writeFields: () => ({}),
});
