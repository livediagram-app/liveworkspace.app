// A revert (each product's docs/specs/024-agents/agent-changesets.md "Revert"): the changeset's inverse applied as a new
// changeset by the reverter, leaving every element changed since and listing it as kept. Anyone with edit access to the tab
// may revert; a person's revert is never held, a token's is.

import { changesetLog } from '@liveworkspace/api-kit/changeset-log';
import {
  heldTargets,
  type HeldSelection,
  type RevertKept,
} from '@liveworkspace/api-kit/changeset-plans';
import type { ElementOp, OpElement } from '@liveworkspace/element-model/element-ops';
import type { ChangesetFields, ChangesetFingerprints } from '../changeset-store';
import {
  SUBMIT_ATTEMPTS,
  ownSelections,
  type AfterChangeset,
  type Named,
  type SubmitResult,
  type Where,
} from './submit';
import type {
  ChangesetAuthor,
  ChangesetWrite,
  ChangesetWriteOutcome,
  ChangesetWritten,
  ItemId,
  StoredTab,
} from './write';

export type RevertArgs<Env, Noun extends string, Item, R, Door> = Named<Noun, Item> & {
  env: Env;
  record: R;
  author: ChangesetAuthor;
  tokenId: string | null;
  tokenName?: string | null;
  frontDoor: Door;
  waitUntil?: (promise: Promise<unknown>) => void;
};

export type RevertBindings<
  Env,
  Noun extends string,
  Item extends { id: string },
  E extends OpElement,
  T extends { elements: E[] },
  R extends ChangesetFields,
  Door,
  A extends RevertArgs<Env, Noun, Item, R, Door>,
  L extends object,
> = {
  /** What the product calls its item: its key in the arguments, a write and a log line (`documentId`). */
  noun: Noun;
  getChangesetPart: (
    env: Env,
    changesetId: string,
    part: 'ops' | 'inverse',
  ) => Promise<string | null>;
  readStoredTab: (env: Env, itemId: string, tabId: string) => Promise<StoredTab<T> | null>;
  lastChangesetRev: (env: Env, tabId: string) => Promise<number | null>;
  planRevert: (
    stored: { elements: E[] },
    ops: ElementOp<E>[],
    inverse: ElementOp<E>[],
    fingerprints: ChangesetFingerprints,
  ) => { elements: E[]; reverted: number; kept: RevertKept[] };
  readSelections: (
    env: Env,
    itemId: string,
    tabId: string,
    tag: string,
  ) => Promise<HeldSelection[] | null>;
  writeChangeset: (env: Env, w: ChangesetWrite<T, Noun>) => Promise<ChangesetWriteOutcome<R>>;
  after: Pick<AfterChangeset<Env, Noun, Item, T, Door>, 'run'>;
  /** The written revert's text. */
  textFor: (written: ChangesetWritten, itemId: string, lint: L) => string;

  /** Refuses what the reverted tab holds that a confined grant may not leave there; null for a product none reaches. */
  confinedRefusal:
    | ((args: A, stored: StoredTab<T>, next: T, where: Where<Noun>) => Promise<SubmitResult | null>)
    | null;
  /** The lint of the reverted tab as the answer carries it, and an answer's when nothing was written. */
  lint: (tab: T, stored: T, where: Where<Noun>) => L;
  noLint: L;
  /** What the write is told of the caller beyond every product's. */
  writeFields: (args: A) => object;
};

export function createChangesetRevert<
  Env,
  Noun extends string,
  Item extends { id: string },
  E extends OpElement,
  T extends { elements: E[] },
  R extends ChangesetFields,
  Door,
  A extends RevertArgs<Env, Noun, Item, R, Door>,
  L extends object,
>(bind: RevertBindings<Env, Noun, Item, E, T, R, Door, A, L>) {
  const notFound = (): SubmitResult => ({ status: 404, body: { error: 'not_found' } });

  return async function revertChangeset(args: A): Promise<SubmitResult> {
    const { env, record } = args;
    const item: Item = args[bind.noun];
    const itemId = { [`${bind.noun}Id`]: item.id } as ItemId<Noun>;
    const where: Where<Noun> & { changesetId: string } = {
      ...itemId,
      tabId: record.tabId,
      changesetId: record.id,
    };
    const [opsPart, inversePart] = await Promise.all([
      bind.getChangesetPart(env, record.id, 'ops'),
      bind.getChangesetPart(env, record.id, 'inverse'),
    ]);
    if (opsPart === null || inversePart === null) return notFound();
    const ops = JSON.parse(opsPart) as ElementOp<E>[];
    const inverse = JSON.parse(inversePart) as ElementOp<E>[];
    for (let attempt = 1; attempt <= SUBMIT_ATTEMPTS; attempt += 1) {
      const [stored, prevRev] = await Promise.all([
        bind.readStoredTab(env, item.id, record.tabId),
        bind.lastChangesetRev(env, record.tabId),
      ]);
      // The tab left the item since: nothing here to revert.
      if (!stored) return notFound();
      const plan = bind.planRevert(stored.tab, ops, inverse, record.fingerprints);
      if (args.tokenId) {
        const selections = await ownSelections(bind, env, item.id, record.tabId, args.author.id);
        const touched = ops.flatMap((op) =>
          op.kind === 'remove' ? [op.id] : op.kind === 'reorder' ? [] : [op.element.id],
        );
        const held = heldTargets(touched, selections);
        if (held.length > 0) {
          changesetLog('info', '[changeset] held', { ...where, held: held.length });
          return { status: 409, body: { error: 'elements_held', held } };
        }
      }
      const next: T = { ...stored.tab, elements: plan.elements };
      const refused = bind.confinedRefusal
        ? await bind.confinedRefusal(args, stored, next, where)
        : null;
      if (refused) return refused;
      const lint = bind.lint(next, stored.tab, where);
      const outcome = await bind.writeChangeset(env, {
        ...itemId,
        tabId: record.tabId,
        stored,
        next,
        orderIndex: stored.orderIndex,
        author: args.author,
        tokenId: args.tokenId,
        tokenName: args.tokenName ?? null,
        ...bind.writeFields(args),
        summary: null,
        baseRev: stored.rev,
        rebasedOver: 0,
        prevRev,
        results: [],
        textFor: (written) => bind.textFor(written, item.id, lint),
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
          bind.after.run(env, {
            ...({ [bind.noun]: item } as Named<Noun, Item>),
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
      return {
        status: 200,
        body: {
          changeset,
          reverted: plan.reverted,
          kept: plan.kept,
          ...(changeset ? lint : bind.noLint),
        },
      };
    }
    return {
      status: 409,
      body: { error: 'tab_busy', message: 'the tab kept changing; try again' },
    };
  };
}
