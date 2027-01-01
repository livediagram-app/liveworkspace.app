// Edits made here while this editor was disconnected (each product's docs/specs/012-collaboration/
// resync-without-reload.md "Work done while disconnected"). Live, the later of two people's changes to the same thing
// stands. Back from a gap, an edit made here is the older one, though it is saved last: where somebody changed the same
// thing meanwhile theirs stands, and the editor says so once. This module knows whether the room is between its drop and
// the catch-up after it, for everything that puts someone else's work under the edits here.
import type { KeepWhose } from '@liveworkspace/element-model/peer-change';
import type { LeaveMine } from '@liveworkspace/element-model/table-change';
import { createListeners } from './listeners';

/** Whose change stands where both changed the same thing, and who is told of each of ours that gave way. */
export type Side = { keep: KeepWhose; leave: LeaveMine };

/** Live: what was edited here goes to the room later, so it stands. Nothing is told. */
export const MINE_LATER: Side = { keep: 'mine', leave: () => {} };

// Which drop the edits here are still to be caught up after, 0 for none: a drop during a catch-up is a new one.
let away = 0;
let drops = 0;

/** What the gap `since` lost has been put under the edits here. */
export function noteRoomCaughtUp(since: number = away): void {
  if (since === away) away = 0;
}

/** The drop whose catch-up has not come yet, or 0. */
export const awaySince = (): number => away;

/** Watches from a save's snapshot on: whether the room was gone then, or has been since (two-people-one-element.md "When
 *  only the live connection is down"). What such a save changed was made over what was there before the gap. */
export function watchForGap(): () => boolean {
  const at = drops;
  const gone = away > 0;
  return () => gone || away > 0 || drops !== at;
}

/** One room's connection, from its making to the editor leaving it: `joined` at each roster, `dropped` at each close. Only
 *  a room that was joined can have left edits made without it. The browser going offline is a drop as well: a socket cut
 *  with the network may take long to say it closed. */
export function watchRoom(): { joined: () => void; dropped: () => void; leave: () => void } {
  let here = false;
  const dropped = () => {
    if (here) away = ++drops;
    here = false;
  };
  window.addEventListener('offline', dropped);
  return {
    joined: () => {
      here = true;
    },
    dropped,
    leave: () => {
      here = false;
      window.removeEventListener('offline', dropped);
      noteRoomCaughtUp();
    },
  };
}

const left = createListeners();
/** Told when something changed here gave way to someone else's change (useUndoLeftNotice says it). */
export const onEditLeft = left.subscribe;

// One notice for everything that gives way together: a reconnect replays many ops, and React may run an update twice.
const QUIET_MS = 1_500;
let quietUntil = 0;
let waiting = false;

/** Says, soon and once, that someone else's change stays over one made here. Safe inside a state update. */
export function sayEditLeft(): void {
  if (waiting || Date.now() < quietUntil) return;
  waiting = true;
  setTimeout(() => {
    waiting = false;
    quietUntil = Date.now() + QUIET_MS;
    left.notify();
  }, 0);
}

/** The side for one op or one read: whether the edits here were made while the room was gone. */
export const sideOf = (wasAway: boolean = away > 0): Side => ({
  keep: wasAway ? 'theirs' : 'mine',
  leave: sayEditLeft,
});
