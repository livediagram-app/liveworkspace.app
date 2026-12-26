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

/** Whether a failed ask may still have made its item: no answer came, or the index could not say. A refusal made none. */
export const maybeMade = (err: unknown): boolean =>
  !(err instanceof IndexError) || err.status < 400 || err.status >= 500;
