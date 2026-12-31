// A document's slide deck saves on its own, beside the tabs' autosave (livediagram's and livedocuments'
// docs/specs/012-collaboration, "Saving"): one save at a time, each built on the deck last stored, and one that failed
// for want of a connection or a session kept and sent again, as a tab's save is.
import { ApiError } from './api/api-error';
import { isSignInLapsedError } from './api/sign-in-lapsed';
import { lastTokenAnswer, onSessionMayBeBack } from './api/token-answer-note';
import { noteDeckSave } from './save-health';

/** Sends one deck save, built on the deck it is given; resolves when the save has landed, rejects when it failed.
 *  `unload`: the page is going, so it must go synchronously and outlive the page. */
export type DeckSend = (presentationBase: string | null, unload: boolean) => Promise<void>;

export type DeckSaveQueue = {
  /** Saves `serialised`: at once when no save is in flight, else after it, on its outcome. `unload` goes at once. */
  save(serialised: string | null, send: DeckSend, opts?: { unload?: boolean }): void;
  /** Whether a save is on the wire, waits to go again, or last went out within `ms`: the stored deck may lack it. */
  unsettled(ms: number): boolean;
  /** The newest deck not known to be stored, a refused one included; null when all of them landed. */
  unsaved(): { serialised: string | null } | null;
  /** Lets go of every deck not stored: kept somewhere else, or the item no longer takes one. */
  drop(): void;
};

// 5 s, 10 s, 20 s, 40 s, then a minute between attempts, as a tab's save (useAutosaveCore).
const retryDelayMs = (attempt: number): number => Math.min(60_000, 5_000 * 2 ** attempt);

// A failure that says nothing of the deck itself: no answer, a timeout, a rate limit, a server error, or no session.
function worthRetrying(err: unknown): boolean {
  if (isSignInLapsedError(err) || !(err instanceof ApiError)) return true;
  return err.status === 0 || err.status === 408 || err.status === 429 || err.status >= 500;
}

function refusalOf(err: unknown): 'forbidden' | 'tooLarge' | 'refused' {
  if (!(err instanceof ApiError)) return 'refused';
  if (err.status === 403) return 'forbidden';
  return err.status === 413 ? 'tooLarge' : 'refused';
}

/**
 * Deck saves one at a time. `baseRef` holds the deck last **stored**: a save is built on it and moves it on only once
 * it lands, so a failed save leaves it where it was, and the next save sends the failed one's changes again as this
 * editor's rather than letting a merge read them as removed elsewhere. A save asked for while one is in flight waits
 * for it and is built on its outcome; only the newest waiting deck goes (each is whole). An unload save cannot wait
 * (the page is going): it goes at once on the deck last stored, which at worst sends the in-flight save again.
 *
 * `onFailed` hears each failure once: a retry that fails again says nothing, since the banner stays up meanwhile.
 * `worthKeeping` answers false for a failure no retry can fix (the item is in the Trash).
 */
export function deckSaveQueue(
  baseRef: { current: string | null },
  onFailed: (err: unknown) => void,
  worthKeeping: (err: unknown) => boolean = () => true,
): DeckSaveQueue {
  // `builtOn`: set once it has failed, the deck it was built on, whatever has been loaded since.
  type Save = { serialised: string | null; send: DeckSend; builtOn?: string | null };
  let inFlight: Save | null = null;
  let waiting: Save | null = null;
  // The save that failed and goes again, and what brings it back early.
  let owed: Save | null = null;
  // One refused for good: nothing sends it again, and it is still nowhere but here.
  let refused: Save | null = null;
  let stopWaiting = () => {};
  let attempt = 0;
  let lastSentAt = -Infinity;

  const baseOf = (save: Save) => (save.builtOn === undefined ? baseRef.current : save.builtOn);
  const again = () => {
    const save = owed;
    if (save) run(save);
  };
  const leave = () => {
    if (owed) void owed.send(baseOf(owed), true).catch(() => {});
  };
  const hold = (save: Save, err: unknown) => {
    owed = save;
    noteDeckSave(isSignInLapsedError(err) && lastTokenAnswer() !== null ? 'lapsed' : 'failing');
    const timer = setTimeout(again, retryDelayMs(attempt++));
    const off = onSessionMayBeBack(again);
    window.addEventListener('online', again);
    window.addEventListener('pagehide', leave);
    stopWaiting = () => {
      clearTimeout(timer);
      off();
      window.removeEventListener('online', again);
      window.removeEventListener('pagehide', leave);
      stopWaiting = () => {};
    };
  };

  const run = (save: Save) => {
    stopWaiting();
    const retried = owed === save;
    owed = null;
    refused = null;
    inFlight = save;
    lastSentAt = Date.now();
    const builtOn = baseOf(save);
    void save
      .send(builtOn, false)
      .then(() => {
        // Unless a load moved the base meanwhile (another document opened): that one is the newer.
        if (baseRef.current === builtOn) baseRef.current = save.serialised;
        attempt = 0;
        noteDeckSave(null);
      })
      .catch((err: unknown) => {
        if (!retried) onFailed(err);
        // A newer deck is whole, so it takes this one's place.
        if (waiting || inFlight !== save) return;
        if (worthRetrying(err) && worthKeeping(err)) {
          hold({ ...save, builtOn }, err);
          return;
        }
        attempt = 0;
        refused = save;
        // Refused: unsaved until a later deck lands, and said for as long. One in the Trash is said by the autosave.
        noteDeckSave(worthKeeping(err) ? refusalOf(err) : null);
        if (retried) onFailed(err);
      })
      .finally(() => {
        if (inFlight !== save) return;
        inFlight = null;
        const next = waiting;
        waiting = null;
        if (next) run(next);
      });
  };

  return {
    save(serialised, send, opts = {}) {
      if (opts.unload) {
        // The newest deck is this one, so it is what is owed too, should the page live on (the editor left for another
        // page of the app with no session to send with).
        if (owed) owed = { serialised, send };
        lastSentAt = Date.now();
        void send(baseRef.current, true).catch(() => {});
        return;
      }
      if (inFlight) waiting = { serialised, send };
      else run({ serialised, send });
    },
    unsaved: () => waiting ?? inFlight ?? owed ?? refused,
    drop() {
      stopWaiting();
      waiting = inFlight = owed = refused = null;
      attempt = 0;
      noteDeckSave(null);
    },
    unsettled: (ms) =>
      inFlight !== null || waiting !== null || owed !== null || Date.now() - lastSentAt < ms,
  };
}
