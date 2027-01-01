import {
  createOwnWrites,
  elementsBeforeWrite,
  holdOwnWriteKeys,
  ownWriteKey as keyOf,
  type HeldTab,
  type OwnWrites,
} from './own-writes';

// This editor's element writes the room has not sequenced yet (docs/specs/012-collaboration/realtime-conflict-resolution.md
// "Same-element edits converge").
//
// A save derives its element ops at the snapshot, writes the tab, then sends the ops; the room orders them after any
// peer op it already had. A peer's whole-element `update` for the same element that reaches this editor before the room
// confirms ours was therefore ordered BEFORE ours, and ours replaces it on every other screen. Applying it here would
// leave this screen alone on the peer's copy: both people dragging one element at once each ended up seeing the
// other's position, until a reload. So while an element is held, a peer's `update` of it is not taken whole: what it
// changed is put beside what we wrote (peerOpBeforeOwnWrite), on this screen alone, and the next save gives everyone both.
//
// Only a peer's `update` or `patch` is held back: our later whole-element write replaces either on every screen. A
// peer's `remove` ordered first still wins, because our later `update` of a removed element is a no-op everywhere;
// an `add` is a new id. A hold is released when the room confirms the op, when the
// write fails, or when the room cannot say (a closed socket, a timeout), so an element is never held for good.

// The counts live in own-writes.ts; this file turns element ops into its keys, for every editor whose room relays them.

// The parts of an element op this file reads, whatever the editor's own element types.
type WrittenOp = { kind: string; element?: { id: string } };

// A room op as it is read here: one of an element's (`el`), or any other.
type PeerOp =
  | { kind: 'el'; tabId: string; op: { kind: string; id?: string; element?: unknown } }
  | { kind: string };

export type OwnElementWrites = OwnWrites;

export const createOwnElementWrites = createOwnWrites;

// The element an op writes in full, if any: an add or an update.
function writtenId(op: WrittenOp): string | null {
  return op.kind === 'add' || op.kind === 'update' ? (op.element?.id ?? null) : null;
}

/** Holds the elements `ops` write on `tabId`; the returned function releases them, once. `before`: the tab as everyone
 *  has it, which the writes were made over. */
export function holdOwnWrites(
  writes: OwnElementWrites,
  tabId: string,
  ops: readonly WrittenOp[],
  before?: HeldTab,
): () => void {
  const keys = ops.flatMap((op) => {
    const id = writtenId(op);
    return id === null ? [] : [keyOf(tabId, id)];
  });
  return holdOwnWriteKeys(writes, keys, elementsBeforeWrite(before));
}

/** Whether a peer's op is a whole-element update of an element this editor is writing, ordered before our write. */
export function isSupersededByOwnWrite(writes: OwnElementWrites, op: PeerOp): boolean {
  if (!('op' in op) || op.kind !== 'el' || writes.held.size === 0) return false;
  const id =
    op.op.kind === 'update'
      ? (op.op.element as { id?: unknown } | null)?.id
      : op.op.kind === 'patch'
        ? op.op.id
        : undefined;
  return typeof id === 'string' && writes.held.has(keyOf(op.tabId, id));
}
