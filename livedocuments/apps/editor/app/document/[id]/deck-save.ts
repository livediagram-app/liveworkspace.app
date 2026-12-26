import {
  deckSaveQueue as createDeckSaveQueue,
  type DeckSaveQueue,
} from '@liveworkspace/workbench/lib/deck-save-queue';
import { isDocumentTrashedError } from '@/lib/document-trashed';
import { SAVE_FORBIDDEN_MESSAGE, SAVE_SIGNED_OUT_MESSAGE, saveFailureStatus } from './save-failure';

// The editor's deck save (docs/specs/012-collaboration/speaker-note-cards.md "Two people writing at once" and
// "Saving"): each save carries the deck it was built on, and a refused or failed save is said, never swallowed, since
// the speaker would go on writing cards that never leave the browser.

export const DECK_TOO_LARGE_MESSAGE = 'Speaker notes are too long to save. Shorten some cards.';
export const DECK_SAVE_FAILED_MESSAGE = 'Couldn’t save your speaker notes. Check your connection.';

/**
 * What a failed deck save says: a deck past the cap (alone, or merged with another person's cards) how to make it
 * fit, the rest what a tab's save says. Null for a document in the Trash: the autosave reports that, once.
 */
export function deckSaveFailureMessage(err: unknown): string | null {
  if (isDocumentTrashedError(err)) return null;
  switch (saveFailureStatus(err)) {
    case 'tooLarge':
      return DECK_TOO_LARGE_MESSAGE;
    case 'forbidden':
      return SAVE_FORBIDDEN_MESSAGE;
    case 'unauthenticated':
      return SAVE_SIGNED_OUT_MESSAGE;
    default:
      return DECK_SAVE_FAILED_MESSAGE;
  }
}

/** This editor's deck saves (@liveworkspace/workbench/lib/deck-save-queue), one at a time on the deck last stored. */
export function deckSaveQueue(
  baseRef: { current: string | null },
  showError: (message: string) => void,
): DeckSaveQueue {
  return createDeckSaveQueue(
    baseRef,
    (err) => {
      const message = deckSaveFailureMessage(err);
      if (message) showError(message);
    },
    (err) => !isDocumentTrashedError(err),
  );
}

export type { DeckSaveQueue };
