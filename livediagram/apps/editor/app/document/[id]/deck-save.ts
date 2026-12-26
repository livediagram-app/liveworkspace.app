import {
  deckSaveQueue as createDeckSaveQueue,
  type DeckSaveQueue,
} from '@liveworkspace/workbench/lib/deck-save-queue';
import { saveFailureStatus } from '@liveworkspace/workbench/lib/api/save-failure';
import { isDocumentTrashedError } from '@/lib/document-trashed';

export type { DeckSaveQueue };

// The editor's slide deck save (docs/specs/012-collaboration/presentation-mode.md "Persistence"): a refused or failed
// save is said, never swallowed, since the slides would go on being arranged and never leave the browser.

export const DECK_SAVE_FAILED_MESSAGE = 'Couldn’t save your slides. Check your connection.';
const DECK_SIGNED_OUT_MESSAGE = 'Your sign-in has lapsed, so changes aren’t saving. Sign in again.';
const DECK_FORBIDDEN_MESSAGE =
  'You can no longer edit this canvas. Export a copy to keep your changes.';

/** What a failed deck save says. Null for a canvas in the Trash: the autosave reports that, once. */
export function deckSaveFailureMessage(err: unknown): string | null {
  if (isDocumentTrashedError(err)) return null;
  const status = saveFailureStatus(err);
  if (status === 'forbidden') return DECK_FORBIDDEN_MESSAGE;
  return status === 'unauthenticated' ? DECK_SIGNED_OUT_MESSAGE : DECK_SAVE_FAILED_MESSAGE;
}

/** This editor's deck saves, one at a time. The stored deck is replaced whole, so no save is built on another. */
export function deckSaveQueue(showError: (message: string) => void): DeckSaveQueue {
  return createDeckSaveQueue(
    { current: null },
    (err) => {
      const message = deckSaveFailureMessage(err);
      if (message) showError(message);
    },
    (err) => !isDocumentTrashedError(err),
  );
}
