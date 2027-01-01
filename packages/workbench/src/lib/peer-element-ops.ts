// A peer's element ops as the undo snapshots take them: only what each changed (liveworkspace/docs/specs/011-workbench/
// undo-with-others.md). On screen an op is applied as it came; `changedBy` adds to each update what it changed, told
// against the element as everyone had it just before, and `onSnapshot` applies that to an older copy of the tab, in one
// pass for a whole run of ops.
//
// Generic over the element: each editor binds its own merge (which keeps the answers, ticks and comments that travel on
// their own) and its own batched apply.
import {
  peerChange,
  withPeerChange,
  type PeerChange,
} from '@liveworkspace/element-model/peer-change';
import { GRID_FIELDS } from '@liveworkspace/element-model/table-change';
import type { OpElement, RoomElementOp } from '@liveworkspace/element-model/element-ops';
import { sameJsonValue } from '@liveworkspace/model-core/same-json-value';
import { applyMergedElementOps, type ElementOpOf } from './merged-element-ops';
import { followTables } from './follow-tables';
import type { LeaveAsIs, RemoteOp } from './remote-op-log';

/** An element op, and for an update what it changed. */
export type PeerElementOp<E extends OpElement> = ElementOpOf<E> & { change?: PeerChange<E> };

type Tab<E> = { id: string; elements: E[] };

export function createPeerElementOps<E extends OpElement>(editor: {
  merge: (local: E, incoming: E) => E;
  applyAll: (elements: E[], ops: ElementOpOf<E>[]) => E[];
  applyOne: (elements: E[], op: RoomElementOp<E>) => E[];
  // Fields everyone writes and undo never takes back (the product's LIVE_ELEMENT_FIELDS).
  live: readonly string[];
}) {
  const { merge, applyAll, applyOne, live } = editor;

  /** `ops` with what each update changed in `base`, the tab's elements as everyone had them before them. An update of an
   *  element not there is left whole. Null when one is a patch nothing can be told about. Costs the elements the ops
   *  name, and for more than one op an index of the tab. */
  function changedBy(
    ops: readonly RoomElementOp<E>[],
    base: readonly E[] | undefined,
  ): PeerElementOp<E>[] | null {
    const byId = ops.length > 1 ? new Map(base?.map((el) => [el.id, el] as const)) : null;
    const find = (id: string) => (byId ? byId.get(id) : base?.find((el) => el.id === id));
    const out: PeerElementOp<E>[] = [];
    for (const op of ops) {
      if (op.kind === 'reorder') {
        out.push(op);
        continue;
      }
      if (op.kind === 'remove') {
        byId?.delete(op.id);
        out.push(op);
        continue;
      }
      const was = find(op.kind === 'patch' ? op.id : op.element.id);
      if (op.kind === 'patch') {
        if (!was) return null;
        const element = applyOne([was], op)[0]!;
        const named = [...Object.keys(op.set), ...(op.clear ?? [])];
        byId?.set(op.id, element);
        out.push({ kind: 'update', element, change: peerChange(was, element, live, named)! });
        continue;
      }
      const element = was ? merge(was, op.element) : op.element;
      const change = was && peerChange(was, element, live);
      byId?.set(element.id, element);
      out.push(change ? { ...op, change } : op);
    }
    return out;
  }

  /** `elements`, an older copy of the tab's, with the changes of `ops` (changedBy). */
  function onSnapshot(
    elements: E[],
    ops: readonly PeerElementOp<E>[],
    leave: LeaveAsIs = () => {},
  ): E[] {
    return applyMergedElementOps(
      elements,
      ops,
      (local, incoming, { change }: PeerElementOp<E>) =>
        merge(
          local,
          change
            ? withPeerChange(local, change, (what, mine) => leave(change, what, mine))
            : incoming,
        ),
      applyAll,
    );
  }

  /** `rebased`, snapshots a peer's whole tabs (`theirs`) were put under, each element's own edits back on top, with what
   *  they changed since `base` in an element the snapshot holds differently put in again: those edits went back field by
   *  whole field, a table's words all together, over theirs. */
  function underSnapshot<T extends Tab<E>>(
    rebased: T[],
    snapshot: readonly T[],
    base: readonly T[],
    theirs: readonly T[],
    leave: LeaveAsIs,
  ): T[] {
    return rebased.map((tab) => {
      const [mine, was, now] = [snapshot, base, theirs].map((tabs) =>
        tabs.find((t) => t.id === tab.id),
      );
      if (!mine || !was || !now || mine === was) return tab;
      const index = (t: T) => new Map(t.elements.map((el) => [el.id, el] as const));
      const [mineBy, wasBy, nowBy] = [index(mine), index(was), index(now)];
      let changed = false;
      const elements = tab.elements.map((el) => {
        const [m, w, n] = [mineBy.get(el.id), wasBy.get(el.id), nowBy.get(el.id)];
        // A table that says the same can still hold its rows in another order: two blank ones moved past each other.
        if (!m || !w || !n || m === w || (m.type !== 'table' && sameJsonValue(m, w))) return el;
        const change = peerChange(w, merge(w, n), live);
        // What everyone writes was settled as the tab went under.
        const own = change && { ...change, steps: change.steps.filter((s) => !s.quiet) };
        const next = own
          ? withPeerChange(ownTable(el, m, own), own, (what, v) => leave(n, what, v))
          : el;
        changed ||= next !== el;
        return next;
      });
      return changed ? { ...tab, elements } : tab;
    });
  }

  /** A peer's whole tabs (`theirs`), or what a resync read, as the history logs them: `take` puts them on screen, what
   *  was edited here and not saved yet back on top; a snapshot keeps its own edits the same way (`under`, `take` unless
   *  given), but for what they changed since `base`, which is theirs. */
  function wholeTabs<T extends Tab<E>>(
    take: (tabs: T[]) => T[],
    base: readonly T[],
    theirs: readonly T[],
    under: (tabs: T[]) => T[] = take,
  ): RemoteOp<T[]> & { onSnapshot: (tabs: T[], leave: LeaveAsIs) => T[] } {
    followTables(base, theirs);
    return Object.assign((tabs: T[]) => take(tabs), {
      onSnapshot: (tabs: T[], leave: LeaveAsIs) =>
        underSnapshot(under(tabs), tabs, base, theirs, leave),
    });
  }

  return { changedBy, onSnapshot, underSnapshot, wholeTabs };
}

// A table gone under a peer's tab, as the snapshot had it (`mine`) where their change is put on what it held: its grid,
// whose fields went back one by one, the cells of one size and the looks of another, and the height their growth is
// added to.
function ownTable<E extends OpElement>(el: E, mine: E, change: PeerChange<E>): E {
  if (el.type !== 'table' || mine.type !== 'table') return el;
  const grew = change.steps.some((s) => s.taller !== undefined);
  const out = { ...el } as Record<string, unknown>;
  for (const f of [...GRID_FIELDS, ...(grew ? ['height'] : [])]) {
    const own = (mine as Record<string, unknown>)[f];
    if (own === undefined) delete out[f];
    else out[f] = own;
  }
  return out as E;
}

/** One editor's: what createPeerElementOps gives it. */
export type PeerElementOps<E extends OpElement> = ReturnType<typeof createPeerElementOps<E>>;
