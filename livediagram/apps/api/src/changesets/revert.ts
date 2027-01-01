import {
  createChangesetRevert,
  type RevertArgs as SharedArgs,
} from '@liveworkspace/api-core/changesets/revert';
import type { LintReport } from '@livediagram/api-schema';
import type { Element, ElementOp, Tab } from '@livediagram/document';
import { formatResultLines } from '@livediagram/edit-operations';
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
  // The agent's name for the record (CS49); null for a person.
  agentName?: string | null;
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
  lint: (tab, stored, where) => ({ lint: lintResult(tab, where, stored) }),
  noLint: { lint: null },
  writeFields: (args) => ({ agentName: args.agentName ?? null }),
});

// The changeset's tab as its revert would leave it now, written nowhere (Compare Versions' "Before a change",
// docs/specs/013-workspace/compare-versions.md, CV9): the same plan as the revert below, on the stored tab. Null when
// its parts or its tab are gone.
export async function tabBeforeChangeset(
  env: DocumentEnv,
  documentId: string,
  record: ChangesetRecord,
): Promise<{ tab: StoredTabBody; kept: number } | null> {
  const [opsPart, inversePart, stored] = await Promise.all([
    getChangesetPart(env, record.id, 'ops'),
    getChangesetPart(env, record.id, 'inverse'),
    readStoredTab(env, documentId, record.tabId),
  ]);
  if (opsPart === null || inversePart === null || !stored) return null;
  const ops = JSON.parse(opsPart) as ElementOp[];
  const inverse = JSON.parse(inversePart) as ElementOp[];
  const plan = planRevert(stored.tab, ops, inverse, record.fingerprints);
  return { tab: { ...stored.tab, elements: plan.elements }, kept: plan.kept.length };
}

type StoredTabBody = NonNullable<Awaited<ReturnType<typeof readStoredTab>>>['tab'];
