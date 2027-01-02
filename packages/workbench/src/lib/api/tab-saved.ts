// A landed save announced to the room (each product's docs/specs/006-*/delta-saves.md "A peer's save moves the base
// copy"): the revision it wrote and the digest of what is stored at it, when this editor holds that copy. Every
// editor's saveTabAndRelay calls it after relaying the save's element ops on the same socket, so every peer has
// applied them first, and before the save settles, so the tab's next save cannot relay its ops in between.
import {
  ROOM_RELAY_MAX_CHARS,
  ZERO_DIGEST,
  type TabSavedOp,
} from '@liveworkspace/api-schema/tab-delta';
import { debugLog } from '../debug-log';

type AnnounceRoom = { send: (msg: { kind: 'op'; op: TabSavedOp }) => void };

/** Sends `tab-saved` for a save of `tabId` that wrote `rev`. Never throws: an announcement is an optimisation, and a
 *  peer without one saves whole as before. With `refetch` (the save's ops were too large to relay, livedesign's
 *  delta-saves.md "A save too large to relay") it is sent even with no digest held, carrying ZERO_DIGEST, so every
 *  peer reads the tab again. */
export async function announceTabSave(
  tabId: string,
  rev: number,
  room: () => AnnounceRoom | null,
  digestOf: (tabId: string, rev: number) => Promise<string | null>,
  refetch = false,
): Promise<void> {
  if (!room()) return;
  try {
    const digest = (await digestOf(tabId, rev).catch(() => null)) ?? (refetch ? ZERO_DIGEST : null);
    if (digest)
      room()?.send({
        kind: 'op',
        op: {
          kind: 'tab-saved',
          tabId,
          rev,
          digest,
          ...(refetch ? { refetch: true as const } : {}),
        },
      });
  } catch {
    // Nothing announced.
  }
}

const readAgainOp = (tabId: string, rev: number): TabSavedOp => ({
  kind: 'tab-saved',
  tabId,
  rev,
  digest: ZERO_DIGEST,
  refetch: true,
});

/** Tells the room of a save of `tabId` that began or landed with the room gone, in place of its ops (watchForGap): every
 *  peer reads the tab again. `saved` is what the save answered, its revision when it is a number. */
export function announceSaveAfterGap(
  tabId: string,
  saved: unknown,
  room: AnnounceRoom | null,
): void {
  debugLog('[autosave] a save crossed a gap in the room', { tabId });
  room?.send({ kind: 'op', op: readAgainOp(tabId, typeof saved === 'number' ? saved : 0) });
}

/** Tells the room of a save of `tabId` that landed with nobody answering it (delta-saves.md "A save nobody answered"):
 *  its element ops, which follow a save's answer, never went, so every peer reads the tab again. */
export function announceUnheardSave(tabId: string, rev: number, room: AnnounceRoom | null): void {
  debugLog('[autosave] an unanswered save had landed', { tabId, rev });
  room?.send({ kind: 'op', op: readAgainOp(tabId, rev) });
}

/** A landed save's ops, each naming the revision it wrote (`savedRev`), so a peer whose copy of the tab holds that revision
 *  already leaves them out (../held-changes.ts). `saved` is what the save answered. */
export function opsOfSave<Op extends { kind: string }>(ops: Op[], saved: unknown): Op[] {
  return typeof saved === 'number' ? ops.map((op) => ({ ...op, savedRev: saved })) : ops;
}

/** The ops that arrived while a tab was being read that the copy read, at `rev`, may not hold. */
export const opsNotIn = <E extends { op: object }>(entries: readonly E[], rev: number): E[] =>
  entries.filter(({ op }) => !(((op as { savedRev?: unknown }).savedRev as number) <= rev));

/** The ops that fit a room frame, and whether any did not. An op over ROOM_RELAY_MAX_CHARS (a whole-tab op after a
 *  large import or paste) would be dropped unread by the room, so it is kept out, and the save's `tab-saved` is sent
 *  with `refetch` instead (each product's delta-saves.md "A save asking for a refetch"). */
export function opsWithinRelay<Op extends { kind: string }>(
  ops: Op[],
): { ops: Op[]; refetch: boolean } {
  let refetch = false;
  const kept = ops.filter((op) => {
    const chars = JSON.stringify({ kind: 'op', op }).length;
    if (chars <= ROOM_RELAY_MAX_CHARS) return true;
    refetch = true;
    debugLog('[autosave] relay too large', { kind: op.kind, chars });
    return false;
  });
  return { ops: refetch ? kept : ops, refetch };
}

type Reads = (scope: { tabIds?: string[]; joined?: boolean }) => Promise<unknown>;

// How long a tab not open here waits for the others saved with it, and for the tab list stored after them, before the
// list is read. Safe range: 0 to 2 s.
const LIST_READ_MS = 300;
let listRead: (() => void) | null = null;

/** A `tab-saved` that asks for a read (`refetch`): the tab is read again in place. One whose content is not held here
 *  shows its name alone, and one added meanwhile nothing at all, so the item's stored list is read for it, once for all
 *  saved together (resync-without-reload.md "A save the room never heard of"). */
export function readSavedTab(tabId: string, loaded: boolean, read: Reads): void {
  if (loaded) {
    void read({ tabIds: [tabId] });
    return;
  }
  if (!listRead) setTimeout(() => listRead?.(), LIST_READ_MS);
  listRead = () => {
    listRead = null;
    void read({ joined: true });
  };
}
