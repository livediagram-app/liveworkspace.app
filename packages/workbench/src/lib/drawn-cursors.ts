import { createListeners } from './listeners';

// Whose live cursors this screen draws right now, by presence id (liveworkspace/docs/specs/011-workbench/
// peer-activity.md "One name per person"): a person whose cursor pill is on the canvas is named there already, so the
// reveal of what they added carries no name tag of its own. Each mounted RemoteCursors list publishes its ids under
// its own key and clears them when it goes; the reveal overlay subscribes. A cursor moving changes nothing here, only
// one coming or going.

const lists = new Map<object, string>();
const listeners = createListeners();
const EMPTY: ReadonlySet<string> = new Set();
let snapshot: ReadonlySet<string> = EMPTY;

function republish() {
  const ids = new Set<string>();
  for (const key of lists.values()) for (const id of key ? key.split('\n') : []) ids.add(id);
  const same = ids.size === snapshot.size && [...ids].every((id) => snapshot.has(id));
  if (same) return;
  snapshot = ids.size === 0 ? EMPTY : ids;
  listeners.notify();
}

/** The ids one cursor list draws now (`owner` names the list); none clears it. */
export function setDrawnCursors(owner: object, ids: readonly string[]): void {
  const key = [...ids].sort().join('\n');
  if (key === '') lists.delete(owner);
  else if (lists.get(owner) === key) return;
  else lists.set(owner, key);
  republish();
}

export const subscribeDrawnCursors = listeners.subscribe;

/** Every presence id whose cursor this screen draws now. A new set only when one comes or goes. */
export const drawnCursorIds = (): ReadonlySet<string> => snapshot;
