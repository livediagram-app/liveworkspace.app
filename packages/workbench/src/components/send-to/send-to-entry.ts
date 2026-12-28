// Send To's entries (liveworkspace/docs/specs/004-index/send-to.md "Where it is"): the element menu, the selection menu
// or a read-only session's toolbar button asks for the dialog with what is selected, and the editor's one host
// (SendToHost, inside SendToPlanHost) opens it. A module-level relay, as Send to Plan's is: the menus and the host sit
// far apart in the tree, and one editor runs per page.
import type { KnowledgeCapture } from '../send-to-knowledge/send-to-knowledge-entry';
import { tellSendReady } from '../send-to-plan/send-ready';

/** An element as Send To reads it: its words for a card or a deck, and where it sits for reading order. */
export type SendToElement = {
  id: string;
  type: string;
  label?: unknown;
  note?: unknown;
  x?: number;
  y?: number;
};

export type SendToAsk = {
  elements: readonly SendToElement[];
  // The app's own way into Send to Plan for this selection (livediagram's Make Plan Cards); the shared picker without.
  plan?: () => void;
  // The app's capture of the selection for Send to Knowledge Base, read on the tile's press; without it the tile says
  // the app does not offer it.
  knowledge?: () => KnowledgeCapture | null;
};

const listeners = new Set<(ask: SendToAsk) => void>();

/** Opens the dialog for this selection. Nothing happens with nothing selected or while no host is up. */
export function openSendTo(ask: SendToAsk): void {
  if (ask.elements.length === 0) return;
  for (const l of [...listeners]) l(ask);
}

/** The host's subscription; answers the unsubscribe. */
export function onSendTo(listener: (ask: SendToAsk) => void): () => void {
  listeners.add(listener);
  tellSendReady();
  return () => {
    listeners.delete(listener);
    tellSendReady();
  };
}

/** Whether a menu or toolbar should offer Send To now: the host is up (an item open, not an embed or Community). */
export const canSendToHere = (): boolean => listeners.size > 0;
