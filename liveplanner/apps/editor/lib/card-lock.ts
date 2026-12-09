// The card lock (docs/specs/012-collaboration/README.md "The card lock"): a card somebody else has open to edit, or
// is dragging, is theirs until they let go, as an element someone has selected is in the other editors
// (docs/specs/007-editor/editor-app.md "concurrent-selection lock"). Ours stays held after we close the card while
// its change is still on the way, as the workbench's selection-write-hold keeps an element held, so a peer who opens
// it next reads what we wrote rather than overwriting it. Pure: the hook (usePlanPresence) holds the state.
import { WRITE_HOLD_MAX_MS } from '@liveworkspace/workbench/lib/selection-write-hold';
import type { LockHolder } from '@liveworkspace/workbench/components/canvas/LockedElementMenu';

export { WRITE_HOLD_MAX_MS };

/** What a person is doing to a card: dragging it, reading it, or editing it (open with the right to change it). */
export type CardHoldState = 'drag' | 'view' | 'edit';

/** Whether a hold keeps others off the card. Reading never does: anyone may read a card someone else reads. */
export const holdLocks = (state: CardHoldState) => state === 'drag' || state === 'edit';

type Hold = { tabId: string; itemId: string; state: CardHoldState };

/** The cards locked to us on `tabId`, with who holds each, in the order the peers are listed. */
export function cardLocksOf(
  holds: ReadonlyMap<string, Hold>,
  peers: readonly LockHolder[],
  tabId: string,
): Map<string, LockHolder[]> {
  const out = new Map<string, LockHolder[]>();
  for (const peer of peers) {
    const hold = holds.get(peer.id);
    if (!hold || hold.tabId !== tabId || !holdLocks(hold.state)) continue;
    const list = out.get(hold.itemId);
    const holder = { id: peer.id, name: peer.name, color: peer.color };
    if (list) list.push(holder);
    else out.set(hold.itemId, [holder]);
  }
  return out;
}

/**
 * What we say we hold: the card we drag, else the card we have open (to edit when we may change it and nobody held
 * it first, else to read), else the card whose change is still on its way. Null: nothing.
 */
export function ownHold(s: {
  draggingId: string | null;
  openId: string | null;
  // We hold the open card to edit: we may change cards and it was not locked to us when we opened it.
  editing: boolean;
  // The card we last edited, while its change has not landed (keepsWriteHold).
  writingId: string | null;
}): { itemId: string; state: CardHoldState } | null {
  if (s.draggingId) return { itemId: s.draggingId, state: 'drag' };
  if (s.openId) return { itemId: s.openId, state: s.editing ? 'edit' : 'view' };
  if (s.writingId) return { itemId: s.writingId, state: 'edit' };
  return null;
}

/** Whether a card we closed stays held: its change has not landed, and not for longer than the workbench's cap. */
export function keepsWriteHold(since: number, now: number, writing: boolean): boolean {
  return writing && now - since < WRITE_HOLD_MAX_MS;
}
