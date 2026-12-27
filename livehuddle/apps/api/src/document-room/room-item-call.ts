// A Space that is a call about an item (docs/specs/012-collaboration/calls-from-items.md, blueprint; the index's
// liveworkspace/docs/specs/004-index/item-calls.md "Joining"): the room keeps the call's id, and tells the index who
// is in the Space whenever that settles, so the item's open editors show "3 in Call". Ids stay here: the index gets a
// count and the names people show, never who they are. One push a settle (ITEM_CALL_SETTLE_MS), none when nothing
// moved, and nothing at all in a Space that is no call. When the call there ends (End Call, or a Calls Space's call over
// for good, Work Tracker 1544) the index clears the mark, or answers the next count with 404, and the room drops it.
// Marking and clearing both tell the open sessions to read the Space's call again.

import { tellSourceChanged } from '@liveworkspace/index-app';
import {
  ITEM_CALL_APP,
  ITEM_CALL_SETTLE_MS,
  IndexError,
  callNames,
} from '@liveworkspace/index-client';
import { indexAppClient } from '../index-service';
import type { DocumentRoom } from './document-room';

const KEY = 'item-call';

// When the count is looked at again without a join or a leave, on the room's alarm and in its storage, so it happens
// though the room was evicted or restarted meanwhile: the last person's leaving has no next change to carry the count,
// and an item left at "1 in Call" is a call that never ends. A push the index did not take goes again soon, each wait
// twice the last up to ITEM_CALL_RETRY_MAX_MS, until it is taken. A count above none is checked every
// ITEM_CALL_CHECK_MS, for a restart that dropped everyone without a word.
const DUE_KEY = 'item-call-due';
export const ITEM_CALL_RETRY_MAX_MS = 60 * 60 * 1000;
export const ITEM_CALL_CHECK_MS = 15 * 60 * 1000;

type CallState = {
  // The call's id, once read: null for a Space that is no call.
  callId: string | null;
  read: boolean;
  timer: ReturnType<typeof setTimeout> | null;
  // The count and names last told, so a settle that changed nothing tells nobody.
  told: string | null;
  // When the alarm looks again, as stored, and the pushes failed in a row.
  due: number | null;
  failed: number;
};

const states = new WeakMap<DocumentRoom, CallState>();

function stateOf(room: DocumentRoom): CallState {
  let state = states.get(room);
  if (!state) {
    state = { callId: null, read: false, timer: null, told: null, due: null, failed: 0 };
    states.set(room, state);
  }
  return state;
}

function setDue(room: DocumentRoom, state: CallState, due: number | null): void {
  if (state.due === due) return;
  state.due = due;
  if (due === null) void room.state.storage.delete(DUE_KEY);
  else void room.state.storage.put(DUE_KEY, due);
  room.armAlarm();
}

/** When the room's alarm is due for the count, or null. */
export const itemCallDue = (room: DocumentRoom): number | null => states.get(room)?.due ?? null;

/**
 * After a wake, before the room arms its alarm: the call's id, and when the count is due. A call with nothing due was
 * last told nobody is here, or was left by a room that kept no due time: it is told once more, so a count left wrong
 * comes right at the room's next wake (its daily upkeep, at the latest).
 */
export async function restoreItemCall(room: DocumentRoom): Promise<void> {
  const callId = (await room.state.storage.get<string>(KEY)) ?? null;
  const state = stateOf(room);
  // A mark that came while this read was out stands.
  if (!state.read) {
    state.callId = callId;
    state.read = true;
  }
  if (!state.callId || state.due !== null) return;
  const due = await room.state.storage.get<number>(DUE_KEY);
  if (state.due === null) state.due = due ?? Date.now() + ITEM_CALL_SETTLE_MS;
}

/** The room's alarm: tell the index who is here when that is due. Safe to call early. */
export async function itemCallAlarm(room: DocumentRoom, now: number): Promise<void> {
  const state = states.get(room);
  if (!state || state.due === null || state.due > now) return;
  await tell(room, state);
  // Still what it was: there is nobody to tell (no call here, or no index), so nothing is due.
  if (state.due !== null && state.due <= now) setDue(room, state, null);
}

/** The room was purged, its storage with it: nothing is due and nothing is remembered. */
export function forgetItemCall(room: DocumentRoom): void {
  const state = states.get(room);
  if (state?.timer) clearTimeout(state.timer);
  states.delete(room);
}

// Every open session reads the Space's call again: a new one shows its item, an ended one shows nothing.
function tellSessions(room: DocumentRoom, documentId: string): void {
  tellSourceChanged(
    { bind: (id) => room.bindDocument(id), broadcast: (frame) => room.broadcast(frame) },
    documentId,
    { app: ITEM_CALL_APP, itemId: documentId, sheetIds: [], calls: true },
  );
}

// The call there ended: no id, no armed push.
async function dropMark(room: DocumentRoom, state: CallState): Promise<void> {
  if (state.timer) clearTimeout(state.timer);
  state.timer = null;
  state.callId = null;
  state.read = true;
  state.told = null;
  state.failed = 0;
  setDue(room, state, null);
  await room.state.storage.delete(KEY);
}

/** The index made this Space a call: keep the id, then tell who is here now. `null`: the call there ended. */
export async function markItemCall(
  room: DocumentRoom,
  documentId: string,
  callId: string | null,
): Promise<void> {
  room.bindDocument(documentId);
  const state = stateOf(room);
  if (callId === null) await dropMark(room, state);
  else {
    await room.state.storage.put(KEY, callId);
    state.callId = callId;
    state.read = true;
    state.told = null;
    noteItemCall(room);
  }
  tellSessions(room, documentId);
}

/** Who is in the Space now, `leaving` left out: each person once, by their presence key, with the name they show. */
export function peopleHere(
  room: DocumentRoom,
  leaving: WebSocket | null = null,
): { people: number; names: string[] } {
  const keys = new Set<string>();
  const names: string[] = [];
  for (const ws of room.state.getWebSockets()) {
    // A socket closing (2) or closed (3) has left, whenever the runtime prunes it.
    if (ws === leaving || ws.readyState === 2 || ws.readyState === 3) continue;
    const session = room.readSession(ws);
    const presence = session?.presence;
    if (!presence?.key || keys.has(presence.key)) continue;
    keys.add(presence.key);
    names.push(session?.verifiedName ?? presence.name);
  }
  return { people: keys.size, names: callNames(names) };
}

async function tell(room: DocumentRoom, state: CallState): Promise<void> {
  if (!state.read) {
    state.callId = (await room.state.storage.get<string>(KEY)) ?? null;
    state.read = true;
  }
  const documentId = room.documentId;
  if (!state.callId || !documentId || !room.roomEnv) return;
  const now = peopleHere(room);
  const said = JSON.stringify(now);
  if (said === state.told) return checkLater(room, state, now.people);
  const client = indexAppClient(room.roomEnv);
  if (!client) return;
  try {
    await client.callPeople(documentId, now);
    state.told = said;
    state.failed = 0;
    checkLater(room, state, now.people);
  } catch (err) {
    // No call here (it ended, or the index never held one): the mark goes, and the sessions read the call again.
    if (err instanceof IndexError && err.status === 404) {
      await dropMark(room, state);
      tellSessions(room, documentId);
      console.info('[room] call mark dropped');
      return;
    }
    console.warn('[room] call people not told', { error: String(err) });
    // Told again by the alarm, and by the next join or leave if that is sooner.
    state.told = null;
    state.failed += 1;
    const wait = Math.min(ITEM_CALL_SETTLE_MS * 2 ** state.failed, ITEM_CALL_RETRY_MAX_MS);
    setDue(room, state, Date.now() + wait);
  }
}

// The index has the count: with someone here it is checked again later, with nobody it is done.
function checkLater(room: DocumentRoom, state: CallState, people: number): void {
  if (people === 0) return setDue(room, state, null);
  const now = Date.now();
  const at = now + ITEM_CALL_CHECK_MS;
  // One write a check, however many come and go between two: a check already ahead stands.
  if (state.due === null || state.due <= now) setDue(room, state, at);
}

/** Someone joined or left: tell the index once it settles. Cheap on a Space that is no call: one storage read ever. */
export function noteItemCall(room: DocumentRoom): void {
  const state = stateOf(room);
  if (state.read && !state.callId) return;
  if (state.timer) return;
  state.timer = setTimeout(() => {
    state.timer = null;
    void tell(room, state);
  }, ITEM_CALL_SETTLE_MS);
}
