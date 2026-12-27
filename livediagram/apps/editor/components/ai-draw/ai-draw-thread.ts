// Draw with AI's threads (docs/specs/024-agents/ai-drawing.md "The tool"): one a tab, kept while the canvas is open
// (never saved), in the store every app's AI shares (@liveworkspace/ask/ai-turns). Beside each turn, what it drew:
// the draft, whether it waits as a preview, was written (and as which changeset) or was discarded, and the elements it
// touched, which a follow-up names to the AI.
import { createAiThreads } from '@liveworkspace/ask/ai-turns';
import type { AiDrawDraft } from '@livediagram/api-schema';
import type { AiDrawNames } from './ai-draw-names';

export type AiDrawOutcome = {
  draft: AiDrawDraft;
  state: 'preview' | 'applying' | 'applied' | 'discarded';
  /** The changeset it was written as, for its Undo. */
  changesetId: string | null;
  /** The canvas and tab names a written create gave, which its Undo puts back. */
  named?: AiDrawNames;
};

const store = createAiThreads();
// Replaced, never changed in place: it is what a component subscribed to the store reads (aiDrawOutcomes).
let outcomes: ReadonlyMap<string, AiDrawOutcome> = new Map();
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((l) => l());
const keyOf = (tabId: string, turnId: string) => `${tabId}\u0000${turnId}`;

export const aiDrawThread = store.thread;
export const startAiDrawTurn = store.start;
export const updateAiDrawTurn = store.update;

export function subscribeAiDraw(listener: () => void): () => void {
  listeners.add(listener);
  const off = store.subscribe(listener);
  return () => {
    listeners.delete(listener);
    off();
  };
}

/** Every turn's outcome, a new map as one changes. */
export const aiDrawOutcomes = (): ReadonlyMap<string, AiDrawOutcome> => outcomes;

/** A turn's outcome: `among` the map a component subscribed to, or as of now. */
export function aiDrawOutcome(
  tabId: string,
  turnId: string,
  among = outcomes,
): AiDrawOutcome | null {
  return among.get(keyOf(tabId, turnId)) ?? null;
}

export function setAiDrawOutcome(tabId: string, turnId: string, next: AiDrawOutcome | null): void {
  const after = new Map(outcomes);
  if (next) after.set(keyOf(tabId, turnId), next);
  else after.delete(keyOf(tabId, turnId));
  outcomes = after;
  notify();
}

export function clearAiDrawThread(tabId: string): void {
  const after = new Map(outcomes);
  for (const turn of store.thread(tabId)) after.delete(keyOf(tabId, turn.id));
  outcomes = after;
  store.clear(tabId);
}

/** For tests: every thread and outcome gone. */
export function resetAiDrawThreads(): void {
  outcomes = new Map();
  store.reset();
  notify();
}
