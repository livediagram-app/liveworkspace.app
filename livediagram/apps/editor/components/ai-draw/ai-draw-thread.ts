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
const outcomes = new Map<string, AiDrawOutcome>();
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

export function aiDrawOutcome(tabId: string, turnId: string): AiDrawOutcome | null {
  return outcomes.get(keyOf(tabId, turnId)) ?? null;
}

export function setAiDrawOutcome(tabId: string, turnId: string, next: AiDrawOutcome | null): void {
  if (next) outcomes.set(keyOf(tabId, turnId), next);
  else outcomes.delete(keyOf(tabId, turnId));
  notify();
}

export function clearAiDrawThread(tabId: string): void {
  for (const turn of store.thread(tabId)) outcomes.delete(keyOf(tabId, turn.id));
  store.clear(tabId);
}

/** For tests: every thread and outcome gone. */
export function resetAiDrawThreads(): void {
  outcomes.clear();
  store.reset();
  notify();
}
