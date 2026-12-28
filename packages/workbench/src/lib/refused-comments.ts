// A comment the server did not take (a lapsed sign-in, no connection, a refusal) exists nowhere else, so its words go
// back to the thread they were written on (each product's "Comments" spec): into its field at once when that is open,
// else when it next is. Words typed and not sent when a field goes away (its thread closed, its card or popover left)
// wait the same way (useUnsentComment). Held for this page only.
import { useEffect, useEffectEvent, useRef, type RefObject } from 'react';

export type RefusedComment<Mention = unknown> = { text: string; mentions: Mention[] };

const held = new Map<string, RefusedComment>();
const listeners = new Set<() => void>();

/** One thread's key: its element, and its cell on a Sheet. */
export const commentFieldKey = (elementId: string, cell?: string | null): string =>
  `${elementId}|${cell ?? ''}`;

/** Keep a refused comment's words for its thread's field, after any already kept. */
export function keepRefusedComment(key: string, refused: RefusedComment): void {
  const before = held.get(key);
  held.set(
    key,
    before
      ? {
          text: `${before.text}\n${refused.text}`,
          mentions: [...before.mentions, ...refused.mentions],
        }
      : refused,
  );
  for (const l of [...listeners]) l();
}

/** Whether a thread's refused words wait for its field to open. */
export const hasRefusedComment = (key: string): boolean => held.has(key);

/** What a thread's field shows once its refused words are back: ahead of anything typed since. */
export const withRefusedWords = (refused: string, now: string): string =>
  now.trim() ? `${refused}\n${now}` : refused;

/** Hands a thread's refused comment to its open field, once. `key` undefined: a field that never takes one. */
export function useRefusedComment<Mention>(
  key: string | undefined,
  onBack: (refused: RefusedComment<Mention>) => void,
): void {
  const back = useEffectEvent(onBack);
  useEffect(() => {
    if (key === undefined) return;
    const take = () => {
      const refused = held.get(key);
      if (!refused) return;
      held.delete(key);
      back(refused as RefusedComment<Mention>);
    };
    take();
    listeners.add(take);
    return () => void listeners.delete(take);
  }, [key]);
}

/** Keeps what is typed in a comment field that goes away before it is sent, to be there when its thread's field next
 *  opens. `words` is the field's text as it is now, '' once sent, cancelled or emptied; `mentionsIn` reads the picks
 *  still in a text. `key` undefined: a field that keeps nothing. */
export function useUnsentComment<Mention>(
  key: string | undefined,
  words: RefObject<string>,
  mentionsIn: (text: string) => Mention[],
): void {
  const gone = useRef(false);
  const leave = useEffectEvent(() => {
    gone.current = true;
    const text = words.current.trim();
    if (key === undefined || !text) return;
    const unsent = { text, mentions: mentionsIn(text) };
    // After every field leaving with this one has gone, so none of them takes the words with it; not at all when
    // the field is back by then.
    queueMicrotask(() => {
      if (gone.current) keepRefusedComment(key, unsent);
    });
  });
  useEffect(() => {
    gone.current = false;
    return () => leave();
  }, []);
}

/** Test seam. */
export function resetRefusedCommentsForTests(): void {
  held.clear();
}
