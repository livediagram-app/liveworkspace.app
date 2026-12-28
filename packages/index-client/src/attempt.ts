// One attempt of a send that makes a new item (liveworkspace/docs/specs/004-index/send-to.md "Trying again"): the
// browser mints an id for it and sends the same one each time the person tries again, so an item an app made too late
// for its answer to be heard is found rather than made twice. The new item's id follows from it at the index
// (liveworkspace/apps/index/src/attempts.ts). A call with none makes a new item every time.

import { IndexError } from './index-error';

const ATTEMPT = /^[A-Za-z0-9_-]{16,64}$/;

/** The attempt a body names: undefined for none, null for one that does not read. */
export const readAttempt = (v: unknown): string | null | undefined =>
  v === undefined ? undefined : typeof v === 'string' && ATTEMPT.test(v) ? v : null;

/** A dialog's attempt: the same id until it is done with (made, or given up), then a new one. `begun`: an id is out
 *  already, so the next ask is another try of it. */
export type Attempt = { id: () => string; begun: () => boolean; done: () => void };

export function newAttempt(mint: () => string = () => crypto.randomUUID()): Attempt {
  let held: string | null = null;
  return {
    id: () => (held ??= mint()),
    begun: () => held !== null,
    done: () => {
      held = null;
    },
  };
}

/** The attempts of a one-press ask with no dialog of its own to hold one (Write It Up, a call's Send Summary): one id for
 *  each thing asked, the same until that ask is made. A failure keeps it, a refusal too: the index answers a page its
 *  app was too slow to say it wrote as a refusal. Changed words are another ask, with an id of their own. */
export type AskAttempts = {
  id: (ask: readonly string[]) => string;
  done: (ask: readonly string[]) => void;
};

export function newAskAttempts(mint: () => string = () => crypto.randomUUID()): AskAttempts {
  const held = new Map<string, string>();
  return {
    id: (ask) => {
      const key = JSON.stringify(ask);
      const id = held.get(key) ?? mint();
      held.set(key, id);
      return id;
    },
    done: (ask) => void held.delete(JSON.stringify(ask)),
  };
}

/** Whether a failed ask may still have made its item: no answer came, or the index could not say. A refusal made none. */
export const maybeMade = (err: unknown): boolean =>
  !(err instanceof IndexError) || err.status < 400 || err.status >= 500;
