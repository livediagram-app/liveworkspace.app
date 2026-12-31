import type { ElementOp } from '@livesites/design';
import type { ChangesetWritten, RevertResponse } from '@livesites/api-schema';
import { getChangesetPart, lastChangesetRev, type ChangesetRecord } from '../db';
import { readRoomSelections } from '../room-client';
import { personTagFor } from '@liveworkspace/api-kit/person-tag';
import type { SiteDTO, SiteEnv } from '../types';
import { afterChangeset } from './after';
import type { FrontDoor } from './front-door';
import { heldTargets } from '@liveworkspace/api-kit/changeset-plans';
import { changesetLog } from '@liveworkspace/api-kit/changeset-log';
import { planRevert } from './plans';
import { readStoredTab } from './stored-tab';
import { WRITE_ATTEMPTS, writeChangeset, type Author } from './write';

// A revert (docs/specs/024-agents/agent-changesets.md "Revert"): the changeset's inverse applied as
// a new changeset by the reverter, leaving every element changed since and listing it as kept.
// Anyone with edit access to the tab may revert; a person's revert is never held, a token's is.

type RevertArgs = {
  env: SiteEnv;
  site: SiteDTO;
  record: ChangesetRecord;
  author: Author;
  tokenId: string | null;
  tokenName?: string | null;
  frontDoor: FrontDoor;
  waitUntil?: (promise: Promise<unknown>) => void;
};

// `rev 7 -> 8 · changeset cs_4f2k9q1m3x`: what the history keeps of the revert.
const writtenLine = (written: ChangesetWritten): string =>
  `rev ${written.previousRev} -> ${written.rev} · changeset ${written.id}`;

export async function revertChangeset(
  args: RevertArgs,
): Promise<{ status: number; body: unknown }> {
  const { env, site: siteItem, record } = args;
  const where = { siteId: siteItem.id, tabId: record.tabId, changesetId: record.id };
  const [opsPart, inversePart] = await Promise.all([
    getChangesetPart(env, record.id, 'ops'),
    getChangesetPart(env, record.id, 'inverse'),
  ]);
  if (opsPart === null || inversePart === null)
    return { status: 404, body: { error: 'not_found' } };
  const ops = JSON.parse(opsPart) as ElementOp[];
  const inverse = JSON.parse(inversePart) as ElementOp[];
  for (let attempt = 1; attempt <= WRITE_ATTEMPTS; attempt += 1) {
    const [stored, prevRev] = await Promise.all([
      readStoredTab(env, siteItem.id, record.tabId),
      lastChangesetRev(env, record.tabId),
    ]);
    // The tab left the site since: nothing here to revert.
    if (!stored) return { status: 404, body: { error: 'not_found' } };
    const plan = planRevert(stored.tab, ops, inverse, record.fingerprints);
    if (args.tokenId) {
      const tag = await personTagFor(siteItem.id, args.author.id);
      const selections = await readRoomSelections(env, siteItem.id, record.tabId, tag);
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
    const outcome = await writeChangeset(env, {
      siteId: siteItem.id,
      tabId: record.tabId,
      stored,
      next,
      author: args.author,
      tokenId: args.tokenId,
      tokenName: args.tokenName ?? null,
      baseRev: stored.rev,
      prevRev,
      textFor: writtenLine,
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
          site: siteItem,
          author: args.author,
          next,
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
      lint: null,
    };
    return { status: 200, body };
  }
  return { status: 409, body: { error: 'tab_busy', message: 'the tab kept changing; try again' } };
}
