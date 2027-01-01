// One changeset's write (each product's docs/specs/024-agents/blueprints/agent-changesets.md "The pipeline" steps 7 to
// 10), shared by a submit, a revert and every other write an agent makes: the tab at the revision it was read, the record
// and its three parts in ONE batch (the revision trigger aborts all of it when the tab moved), then the relay to the
// item's room, which never fails the write. A product binds its store, its room and what else its tabs carry.

import { mintChangesetId } from '@liveworkspace/api-kit/changeset-id';
import type { ElementOp, OpElement } from '@liveworkspace/element-model/element-ops';
import type { ChangesetCounts, ChangesetFields, ChangesetFingerprints } from '../changeset-store';
import { agentKeyFor, byteLength, type ChangesetRoomOpInput } from './room-op';

export type ChangesetAuthor = { id: string; name: string; color: string };

/** What a written changeset answers with. */
export type ChangesetWritten = {
  id: string;
  tabId: string;
  rev: number;
  previousRev: number;
  rebasedOver: number;
};

export type StoredTab<T> = { tab: T; rev: number; orderIndex: number };

/** An item's id under its product's own name for it: `documentId`. */
export type ItemId<Noun extends string> = { [K in `${Noun}Id`]: string };

export type ChangesetWrite<T, Noun extends string> = ItemId<Noun> & {
  tabId: string;
  /** The tab as read; null when the changeset creates it. */
  stored: StoredTab<T> | null;
  next: T;
  orderIndex: number;
  author: ChangesetAuthor;
  tokenId: string | null;
  /** The token's name, for a rule's Who Did It (docs/specs/013-workspace/automations.md "Agent Made Changes"). */
  tokenName?: string | null;
  summary: string | null;
  baseRev: number | null;
  rebasedOver: number;
  prevRev: number | null;
  results: readonly unknown[];
  /** The answer's text for the written changeset (its result lines and footer), stored in the results part for
   * `GET .../changesets/:id`. */
  textFor: (written: ChangesetWritten) => string;
  revertOf: string | null;
};

export type ChangesetWriteOutcome<R> =
  | { kind: 'written'; written: ChangesetWritten; record: R; text: string }
  | { kind: 'unchanged' }
  | { kind: 'stale' }
  | { kind: 'too_large' };

/** A change to a tab that is not to its elements: what the relayed op carries of it, and what the room hears after. */
export type TabChange<Env> = {
  roomFields: object;
  afterRelay: ((env: Env, itemId: string, tabId: string) => Promise<unknown>) | null;
};

export type ChangesetWriteBindings<
  Env,
  E extends OpElement,
  T extends { elements: E[] },
  R extends ChangesetFields,
  Noun extends string,
  W extends ChangesetWrite<T, Noun>,
> = {
  /** What the product calls its item: the `documentId` of a write and its record. */
  noun: Noun;
  db: (env: Env) => D1Database;
  /** The table that links an item to its tabs. */
  linkTable: string;
  partMaxBytes: number;
  diffToElementOps: (before: E[], after: E[]) => ElementOp<E>[];
  invertElementOps: (before: E[], ops: ElementOp<E>[]) => ElementOp<E>[];
  elementFingerprint: (element: E) => string;
  tabWriteStatements: (
    env: Env,
    itemId: string,
    tab: T,
    orderIndex: number,
    at: { expected: number },
    now: number,
  ) => D1PreparedStatement[];
  insertChangesetStatement: (env: Env, record: R) => D1PreparedStatement;
  insertChangesetPartStatement: (
    env: Env,
    changesetId: string,
    part: 'ops' | 'inverse' | 'results',
    data: string,
  ) => D1PreparedStatement;
  revFromBatch: (results: D1Result[]) => number;
  isTabRevStale: (err: unknown) => boolean;
  isTabTooLarge: (err: unknown) => boolean;
  /** Sends the room the product's op, made of the shared fields and what the product added. Never throws. */
  relay: (
    env: Env,
    itemId: string,
    input: ChangesetRoomOpInput<ElementOp<E>, Omit<T, 'elements'>>,
    more: object,
  ) => Promise<unknown>;

  /** The tab with what this writer may not change put back; null for a product whose submit did it all. */
  lockWrite: ((env: Env, w: W) => Promise<T>) | null;
  /** The tab as the store takes it, stamped with what no diff or relay carries. */
  stampTab: (next: T, w: W) => T;
  /** The record's own fields beyond every product's. */
  recordFields: (w: W) => object;
  /** What changed on a tab that exists besides its elements, when that alone is a write; null when nothing did. */
  tabChange: (stored: T, next: T) => TabChange<Env> | null;
  /** Statements that run first in the batch, before the tab moves: they land with the write or not at all. */
  firstStatements: (env: Env, w: W, now: number) => D1PreparedStatement[];
  /** What a write keeps beside the tab's own rows, read before the batch and run right after the tab moves: `next` is
   * the tab as the store takes it. Null for a product that keeps nothing there. */
  besideTab: ((env: Env, w: W, next: T, now: number) => Promise<D1PreparedStatement[]>) | null;
  /** Runs a write that makes its tab, so a Tab Added rule hears who made it. */
  addTab: (env: Env, w: W, write: () => Promise<D1Result[]>) => Promise<D1Result[]>;
  /** A token wrote changeset `id`: once per changeset, in the same stretch as the write. */
  tokenWrote: (env: Env, w: W, id: string, now: number) => void;
  /** What the relayed op carries of the write itself. */
  roomFields: (w: W) => object;
};

export function createChangesetWrite<
  Env,
  E extends OpElement,
  T extends { elements: E[] },
  R extends ChangesetFields,
  Noun extends string,
  W extends ChangesetWrite<T, Noun>,
>(bind: ChangesetWriteBindings<Env, E, T, R, Noun, W>) {
  const itemKey: `${Noun}Id` = `${bind.noun}Id`;
  const linkRace = new RegExp(`UNIQUE constraint failed: (tabs|${bind.linkTable})`);

  // A create that lost to another create of the same tab id: the tab or the link row now exists.
  const isCreateRace = (err: unknown, creates: boolean) =>
    creates && err instanceof Error && linkRace.test(err.message);

  // Each touched element as found and as left; the order found when the changeset reordered (CS17).
  function fingerprintsOf(before: E[], after: E[], ops: ElementOp<E>[]): ChangesetFingerprints {
    const beforeById = new Map(before.map((e) => [e.id, e] as const));
    const afterById = new Map(after.map((e) => [e.id, e] as const));
    const fps: ChangesetFingerprints = { before: {}, after: {} };
    for (const op of ops) {
      if (op.kind === 'reorder') {
        fps.beforeOrder = before.filter((e) => afterById.has(e.id)).map((e) => e.id);
        continue;
      }
      const id = op.kind === 'remove' ? op.id : op.element.id;
      const was = beforeById.get(id);
      const now = afterById.get(id);
      if (was) fps.before[id] = bind.elementFingerprint(was);
      if (now) fps.after[id] = bind.elementFingerprint(now);
    }
    return fps;
  }

  return async function writeChangeset(env: Env, w: W): Promise<ChangesetWriteOutcome<R>> {
    const itemId = (w as ItemId<Noun>)[itemKey];
    const before = w.stored?.tab.elements ?? [];
    const next = bind.lockWrite ? await bind.lockWrite(env, w) : w.next;
    // What turns the stored elements into the next ones, so the record, the relay and the merge on save all say exactly
    // what landed (server rules included).
    const elementOps = bind.diffToElementOps(before, next.elements);
    const creates = w.stored === null;
    const change = w.stored ? bind.tabChange(w.stored.tab, next) : null;
    if (elementOps.length === 0 && !creates && !change) return { kind: 'unchanged' };
    const inverse = bind.invertElementOps(before, elementOps);
    const expected = w.stored?.rev ?? 0;
    const rev = expected + 1;
    const now = Date.now();
    const kept = bind.stampTab(next, w);
    const beside = bind.besideTab ? await bind.besideTab(env, w, kept, now) : [];
    const writtenAs = (id: string): ChangesetWritten => ({
      id,
      tabId: w.tabId,
      rev,
      previousRev: expected,
      rebasedOver: w.rebasedOver,
    });
    const partsFor = (id: string) => ({
      ops: JSON.stringify(elementOps),
      inverse: JSON.stringify(inverse),
      results: JSON.stringify({ results: w.results, text: w.textFor(writtenAs(id)) }),
    });
    const fields: ChangesetFields = {
      id: mintChangesetId(),
      tabId: w.tabId,
      rev,
      baseRev: w.baseRev,
      authorId: w.author.id,
      authorName: w.author.name,
      authorColor: w.author.color,
      tokenId: w.tokenId,
      summary: w.summary,
      fingerprints: fingerprintsOf(before, next.elements, elementOps),
      counts: countsOf(elementOps),
      createdTab: creates,
      revertOf: w.revertOf,
      createdAt: now,
    };
    let record = {
      ...fields,
      [itemKey]: itemId,
      ...bind.recordFields(w),
    } as unknown as R;
    let parts = partsFor(record.id);
    if (Object.values(parts).some((p) => byteLength(p) > bind.partMaxBytes)) {
      return { kind: 'too_large' };
    }
    // One re-mint inside the attempt on an id collision (CS7, E21).
    for (let mint = 0; ; mint += 1) {
      try {
        const first = bind.firstStatements(env, w, now);
        const write = () =>
          bind
            .db(env)
            .batch([
              ...first,
              ...bind.tabWriteStatements(env, itemId, kept, w.orderIndex, { expected }, now),
              ...beside,
              bind.insertChangesetStatement(env, record),
              bind.insertChangesetPartStatement(env, record.id, 'ops', parts.ops),
              bind.insertChangesetPartStatement(env, record.id, 'inverse', parts.inverse),
              bind.insertChangesetPartStatement(env, record.id, 'results', parts.results),
            ]);
        const results = await (creates ? bind.addTab(env, w, write) : write());
        record = { ...record, rev: bind.revFromBatch(results.slice(first.length)) };
        if (w.tokenId) bind.tokenWrote(env, w, record.id, now);
        break;
      } catch (err) {
        if (bind.isTabTooLarge(err)) return { kind: 'too_large' };
        if (bind.isTabRevStale(err) || isCreateRace(err, creates)) return { kind: 'stale' };
        if (mint > 0 || !isIdCollision(err)) throw err;
        record = { ...record, id: mintChangesetId() };
        parts = partsFor(record.id);
      }
    }
    await bind.relay(
      env,
      itemId,
      {
        id: record.id,
        tabId: w.tabId,
        rev: record.rev,
        prevRev: w.prevRev,
        author: { name: w.author.name, color: w.author.color },
        summary: w.summary,
        counts: record.counts,
        elementOps,
        ...(w.tokenId ? { agentKey: await agentKeyFor(w.tokenId) } : {}),
        ...(creates ? { tab: tabFieldsOf(next) } : {}),
        revertOf: w.revertOf,
      },
      { ...bind.roomFields(w), ...change?.roomFields },
    );
    await change?.afterRelay?.(env, itemId, w.tabId);
    const written = writtenAs(record.id);
    return { kind: 'written', record, written, text: w.textFor(written) };
  };
}

function countsOf(ops: readonly ElementOp<OpElement>[]): ChangesetCounts {
  const counts = { added: 0, changed: 0, removed: 0 };
  for (const op of ops) {
    if (op.kind === 'add') counts.added += 1;
    else if (op.kind === 'update') counts.changed += 1;
    else if (op.kind === 'remove') counts.removed += 1;
  }
  return counts;
}

function tabFieldsOf<T extends { elements: unknown }>(tab: T): Omit<T, 'elements'> {
  const { elements: _elements, ...fields } = tab;
  return fields;
}

const isIdCollision = (err: unknown): boolean =>
  err instanceof Error && err.message.includes('agent_changesets.id');
