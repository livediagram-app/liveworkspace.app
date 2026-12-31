import type { ElementOp } from '@livediagram/document';
import type { RevertResponse } from '@livediagram/api-schema';
import { formatResultLines } from '@livediagram/edit-operations';
import { getChangesetPart, lastChangesetRev, type ChangesetRecord } from '../db';
import { readRoomSelections } from '../room-client';
import { personTagFor } from '@liveworkspace/api-kit/person-tag';
import type { DocumentDTO, DocumentEnv } from '../types';
import { afterChangeset } from './after';
import type { FrontDoor } from './front-door';
import { heldTargets } from '@liveworkspace/api-kit/changeset-plans';
import { lintResult } from './lint';
import { changesetLog } from '@liveworkspace/api-kit/changeset-log';
import { planRevert } from './plans';
import type { GalleryTeamClaim } from '@liveworkspace/media';
import { scopedPictureRefusal } from './scoped-pictures';
import { readStoredTab } from './stored-tab';
import { SUBMIT_ATTEMPTS, writtenFooter, type SubmitResult } from './submit';
import { writeChangeset, type Author } from './write';

// A revert (docs/specs/024-agents/agent-changesets.md "Revert"): the changeset's inverse applied as
// a new changeset by the reverter, leaving every element changed since and listing it as kept.
// Anyone with edit access to the tab may revert; a person's revert is never held, a token's is.

type RevertArgs = {
  env: DocumentEnv;
  document: DocumentDTO;
  record: ChangesetRecord;
  author: Author;
  tokenId: string | null;
  tokenName?: string | null;
  // The agent's name for the record (CS49); null for a person.
  agentName?: string | null;
  frontDoor: FrontDoor;
  // A tab-scoped grant's: it places only its own tab's pictures (scoped-pictures.ts).
  tabScoped?: boolean;
  // The author's teams, as their token names them: a tab-scoped grant places its author's own pictures.
  teams: readonly GalleryTeamClaim[] | null;
  waitUntil?: (promise: Promise<unknown>) => void;
};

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

export async function revertChangeset(args: RevertArgs): Promise<SubmitResult> {
  const { env, document, record } = args;
  const where = { documentId: document.id, tabId: record.tabId, changesetId: record.id };
  const [opsPart, inversePart] = await Promise.all([
    getChangesetPart(env, record.id, 'ops'),
    getChangesetPart(env, record.id, 'inverse'),
  ]);
  if (opsPart === null || inversePart === null)
    return { status: 404, body: { error: 'not_found' } };
  const ops = JSON.parse(opsPart) as ElementOp[];
  const inverse = JSON.parse(inversePart) as ElementOp[];
  for (let attempt = 1; attempt <= SUBMIT_ATTEMPTS; attempt += 1) {
    const [stored, prevRev] = await Promise.all([
      readStoredTab(env, document.id, record.tabId),
      lastChangesetRev(env, record.tabId),
    ]);
    // The tab left the document since: nothing here to revert.
    if (!stored) return { status: 404, body: { error: 'not_found' } };
    const plan = planRevert(stored.tab, ops, inverse, record.fingerprints);
    if (args.tokenId) {
      const tag = await personTagFor(document.id, args.author.id);
      const selections = await readRoomSelections(env, document.id, record.tabId, tag);
      const touched = ops.flatMap((op) =>
        op.kind === 'remove' ? [op.id] : op.kind === 'reorder' ? [] : [op.element.id],
      );
      const held = heldTargets(touched, selections);
      if (held.length > 0) {
        changesetLog('info', '[changeset] held', { ...where, held: held.length });
        return { status: 409, body: { error: 'elements_held', held } };
      }
    }
    const next = { ...stored.tab, elements: plan.elements };
    if (args.tabScoped) {
      const refused = await scopedPictureRefusal(env, args.author.id, args.teams, stored.tab, next);
      if (refused) return refused;
    }
    const lint = lintResult(next, where, stored.tab);
    const outcome = await writeChangeset(env, {
      documentId: document.id,
      tabId: record.tabId,
      stored,
      next,
      orderIndex: stored.orderIndex,
      author: args.author,
      tokenId: args.tokenId,
      tokenName: args.tokenName ?? null,
      agentName: args.agentName ?? null,
      summary: null,
      baseRev: stored.rev,
      rebasedOver: 0,
      prevRev,
      results: [],
      textFor: (written) =>
        [...formatResultLines([]), writtenFooter(written, document.id, lint)].join('\n'),
      revertOf: record.id,
    });
    if (outcome.kind === 'stale') {
      changesetLog('warn', '[changeset] lost-race', { ...where, attempt });
      continue;
    }
    if (outcome.kind === 'too_large') return { status: 413, body: { error: 'too_large' } };
    const changeset = outcome.kind === 'written' ? outcome.written : null;
    changesetLog('info', '[changeset] reverted', {
      ...where,
      revertOf: record.id,
      reverted: plan.reverted,
      kept: plan.kept.length,
    });
    if (changeset) {
      args.waitUntil?.(
        afterChangeset.run(env, {
          document,
          author: args.author,
          next: { ...stored.tab, elements: plan.elements },
          stored: stored.tab,
          // The Agent·Reverted event counts reverts of an agent's changeset, whoever reverts it.
          agent: record.tokenId !== null,
          frontDoor: args.frontDoor,
          action: 'Reverted',
        }),
      );
    }
    const body: RevertResponse = {
      changeset,
      reverted: plan.reverted,
      kept: plan.kept,
      lint: changeset ? lint : null,
    };
    return { status: 200, body };
  }
  return { status: 409, body: { error: 'tab_busy', message: 'the tab kept changing; try again' } };
}
