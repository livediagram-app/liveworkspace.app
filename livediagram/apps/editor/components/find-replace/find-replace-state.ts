'use client';

// What Find & Replace keeps while the editor is open (docs/specs/007-editor/find-and-replace.md "Matching"; blueprint
// D76): the query, the replacement, the options and the scope outlive closing Tools, so opening it again picks up
// where it was. Never saved or synced. Also the phone's peek (Tools stepped aside) and the shortcut's ask to focus the
// Find field. A module store, read with useSyncExternalStore, so nothing in the editor renders again for it.
import { useSyncExternalStore } from 'react';
import type { FindScope } from './find-replace-words';

export type FindReplaceSession = {
  query: string;
  replacement: string;
  matchCase: boolean;
  wholeWord: boolean;
  scope: FindScope;
  // On a phone: Tools stepped aside so the canvas shows the match.
  peeking: boolean;
  // Bumped by the shortcut: the open view focuses its Find field.
  focusAsk: number;
};

const START: FindReplaceSession = {
  query: '',
  replacement: '',
  matchCase: false,
  wholeWord: false,
  scope: 'tab',
  peeking: false,
  focusAsk: 0,
};

let session: FindReplaceSession = START;
const listeners = new Set<() => void>();

export function setFindReplace(patch: Partial<FindReplaceSession>): void {
  const next = { ...session, ...patch };
  if ((Object.keys(patch) as (keyof FindReplaceSession)[]).every((k) => next[k] === session[k]))
    return;
  session = next;
  for (const l of listeners) l();
}

export function readFindReplace(): FindReplaceSession {
  return session;
}

/** Back to the start, for tests and a new document. */
export function resetFindReplace(): void {
  setFindReplace(START);
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
};

export function useFindReplaceSession(): FindReplaceSession {
  return useSyncExternalStore(subscribe, readFindReplace, () => START);
}

export function useFindReplacePeek(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => session.peeking,
    () => false,
  );
}
