// Opening a file, and choosing one, from wherever they are asked for (liveworkspace/docs/specs/004-index/linked-files.md
// "Selected", "Placing one"): a face, a toolbar or a palette tile asks here, and the editor's one LinkedFileHost answers.
// A store of its own, so nothing is threaded through an editor to ask, and nothing of the chooser or the viewer is loaded
// until something does.
import { useSyncExternalStore } from 'react';
import { createListeners } from '../../lib/listeners';

export type LinkedFileAsk =
  // `elementId` null: a new one, placed where the host places things.
  { kind: 'choose'; elementId: string | null } | { kind: 'open'; fileId: string };

let current: LinkedFileAsk | null = null;
const listeners = createListeners();

const set = (next: LinkedFileAsk | null) => {
  current = next;
  listeners.notify();
};

export const linkedFileDesk = {
  get: (): LinkedFileAsk | null => current,
  subscribe: listeners.subscribe,
  close: () => set(null),
  show: (fileId: string) => set({ kind: 'open', fileId }),
};

/** Opens the chooser: for an element, whose file it replaces, or for a new one. */
export const chooseLinkedFile = (elementId: string | null): void =>
  set({ kind: 'choose', elementId });

/** Opens a file in its viewer, over the editor. */
export const openLinkedFile = linkedFileDesk.show;

/** Whether something is asked for: an editor that reads a good deal to answer mounts its host only then. */
export const useLinkedFileAsked = (): boolean =>
  useSyncExternalStore(
    linkedFileDesk.subscribe,
    () => current !== null,
    () => false,
  );
