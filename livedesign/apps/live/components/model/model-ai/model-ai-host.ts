// What Edit with AI's view inside Tools works on (docs/specs/032-model/model-ai.md "In Tools"; blueprint "The editor"):
// the model tab's editor view and the editor's Undo, handed over by the canvas chrome. Tools draws the view in another
// tree (the footer), so they meet here, and the Tools row stays one object while the model changes under it.
import { useSyncExternalStore } from 'react';
import type { ModelEditorView } from '@/hooks/editor/useModelEditor';

export type ModelAiHost = { view: ModelEditorView; onUndo: () => void };

let host: ModelAiHost | null = null;
const listeners = new Set<() => void>();

/** The model tab's editor, or null as it goes (another kind of tab, the chrome unmounted). */
export function setModelAiHost(next: ModelAiHost | null): void {
  if (next === host) return;
  host = next;
  for (const l of listeners) l();
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
};

export const modelAiHost = (): ModelAiHost | null => host;

export function useModelAiHost(): ModelAiHost | null {
  return useSyncExternalStore(subscribe, modelAiHost, () => null);
}
