import { mergeRevealKind, type RevealKind } from './changeset-reveals';

// Which elements a person's room op added, changed or removed (liveworkspace/docs/specs/011-workbench/peer-activity.md
// "A peer's edit shows where it lands"). Read structurally, so every editor's op union passes: an element op (`el`:
// add, update, a Participant's patch, remove), one field's delta (`el-delta`), or an article's block ops (`article`). A reorder, a vote, a tab's metadata
// and a whole tab replaced in one go name no element to point at, and give nothing.

export type PeerRevealItems = { tabId: string; items: { id: string; kind: RevealKind }[] };

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null;
const idOf = (v: unknown): string | null =>
  isObj(v) && typeof v.id === 'string' && v.id.length > 0 ? v.id : null;

/** An article paragraph's reveal id: the margin bar beside it (peer-activity.md "Off the canvas"). */
export const articleBlockRevealId = (flow: string, blockId: string): string =>
  `article:${flow}:${blockId}`;

// An article's block ops (livedocuments, liveknowledge): each block put, as changed, so its paragraph gets the bar.
// A removed block has no paragraph left to mark; the style and a whole article gone name none.
function articleItemsOf(tabId: string, op: Obj): PeerRevealItems | null {
  if (typeof op.flow !== 'string' || !Array.isArray(op.ops)) return null;
  const flow = op.flow;
  const ids = new Set<string>();
  for (const o of op.ops as unknown[]) {
    if (!isObj(o)) continue;
    if (o.kind === 'put') {
      const id = idOf(o.block);
      if (id) ids.add(id);
    } else if (o.kind === 'cell' && typeof o.block === 'string' && o.block.length > 0) {
      // One table cell's text: its table is the block marked.
      ids.add(o.block);
    }
  }
  if (ids.size === 0) return null;
  return {
    tabId,
    items: [...ids].map((id) => ({ id: articleBlockRevealId(flow, id), kind: 'changed' as const })),
  };
}

export function peerRevealItemsOf(op: unknown): PeerRevealItems | null {
  if (!isObj(op) || typeof op.tabId !== 'string') return null;
  const tabId = op.tabId;
  if (op.kind === 'el-delta') {
    return typeof op.elementId === 'string' && op.elementId.length > 0
      ? { tabId, items: [{ id: op.elementId, kind: 'changed' }] }
      : null;
  }
  if (op.kind === 'article') return articleItemsOf(tabId, op);
  if (op.kind !== 'el' || !isObj(op.op)) return null;
  const inner = op.op;
  if (inner.kind === 'add') {
    const id = idOf(inner.element);
    return id ? { tabId, items: [{ id, kind: 'added' }] } : null;
  }
  if (inner.kind === 'update') {
    const id = idOf(inner.element);
    return id ? { tabId, items: [{ id, kind: 'changed' }] } : null;
  }
  if (inner.kind === 'patch' || inner.kind === 'remove') {
    const id = idOf(inner);
    return id
      ? { tabId, items: [{ id, kind: inner.kind === 'remove' ? 'removed' : 'changed' }] }
      : null;
  }
  return null;
}

// An agent's changeset, as a person's edit (peer-activity.md "Whose changes"): each element op it carries, by kind (an
// add fades in, an update or a patch pulses, a removal leaves its ghost), or, when the relay carried no ops (too large
// for the room), each element it touched as changed. A reorder names nothing to point at. Read structurally, so every
// editor's ChangesetRoomOp passes. One element named twice keeps the stronger kind (mergeRevealKind).
export function changesetRevealItemsOf(op: unknown): { id: string; kind: RevealKind }[] {
  if (!isObj(op)) return [];
  const items = new Map<string, RevealKind>();
  const put = (id: string | null, kind: RevealKind) => {
    if (!id) return;
    const was = items.get(id);
    items.set(id, was ? mergeRevealKind(was, kind) : kind);
  };
  if (Array.isArray(op.elementOps)) {
    for (const el of op.elementOps as unknown[]) {
      if (!isObj(el)) continue;
      if (el.kind === 'add') put(idOf(el.element), 'added');
      else if (el.kind === 'update') put(idOf(el.element), 'changed');
      else if (el.kind === 'patch') put(idOf(el), 'changed');
      else if (el.kind === 'remove') put(idOf(el), 'removed');
    }
  } else if (Array.isArray(op.touched)) {
    for (const id of op.touched as unknown[]) {
      if (typeof id === 'string' && id.length > 0) put(id, 'changed');
    }
  }
  return [...items].map(([id, kind]) => ({ id, kind }));
}

/** Who an agent's write the api relayed names (`by` on a `system` article op): its name and colour, or null. */
export function systemWriterOf(op: unknown): { name: string; color: string } | null {
  if (!isObj(op) || !isObj(op.by)) return null;
  const { name, color } = op.by;
  return typeof name === 'string' &&
    name.length > 0 &&
    typeof color === 'string' &&
    color.length > 0
    ? { name, color }
    : null;
}
