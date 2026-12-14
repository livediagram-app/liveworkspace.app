'use client';

// A panel's door to Ask from Search (liveworkspace/docs/specs/020-ask/ask.md "Ask from Search"): whether an AI can
// answer here now (signed in, online) and how a question is asked: what the panel's search could show for its words,
// sent to the app's Ask route. The door keeps its identity while that holds; what it looks through is read as a
// question is asked, so the panel's lists changing rebuild nothing.
import { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { askAiChoiceStore } from '../ui/ask-ai-choice';
import type { AskSend } from '../ui/ask-client';
import { findDoor, SEARCH_ASK_WORDS, type FindSources, type SearchAskDoor } from './find';

const subscribeOnline = (listener: () => void): (() => void) => {
  window.addEventListener('online', listener);
  window.addEventListener('offline', listener);
  return () => {
    window.removeEventListener('online', listener);
    window.removeEventListener('offline', listener);
  };
};

/** Whether the browser says it is online. */
export const useOnline = (): boolean =>
  useSyncExternalStore(
    subscribeOnline,
    () => navigator.onLine !== false,
    () => true,
  );

/** The app's own Ask route, as `accountId`, loaded on the first question. */
export const appAskSend = (accountId: string) => (): Promise<AskSend> =>
  import('../ui/ask-client').then((m) => m.askSender(accountId));

export type FindDoorInput = {
  /** A signed-in account asks; a guest is told to sign in. */
  signedIn: boolean;
  sources: FindSources;
  loadSend: () => Promise<AskSend>;
};

/** The panel's sources and sender as they are now, read as a question is asked. */
function latestSources(first: FindDoorInput | null) {
  let input = first;
  return {
    set: (next: FindDoorInput | null) => {
      input = next;
    },
    sources: {
      local: (words: string) => input!.sources.local(words),
      index: (word: string, signal: AbortSignal) =>
        input!.sources.index?.(word, signal) ?? Promise.resolve([]),
    } satisfies FindSources,
    loadSend: () => input!.loadSend(),
  };
}

/** The door for a panel; null where the panel has no Ask AI (`input` null). */
export function useFindDoor(input: FindDoorInput | null): SearchAskDoor | null {
  const online = useOnline();
  // What the door reads as a question is asked: the latest sources, kept without making a new door per render.
  const [reader] = useState(() => latestSources(input));
  useEffect(() => reader.set(input));
  const has = input !== null;
  const unavailable = !input
    ? null
    : !input.signedIn
      ? SEARCH_ASK_WORDS.signedOut
      : !online
        ? SEARCH_ASK_WORDS.offline
        : null;
  return useMemo(
    () =>
      has
        ? findDoor({
            unavailable,
            sources: reader.sources,
            loadSend: reader.loadSend,
            ai: askAiChoiceStore.get,
          })
        : null,
    [has, unavailable, reader],
  );
}
