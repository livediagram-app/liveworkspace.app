// Files dragged in from the computer, over one Explorer: which of its places they are over, so only that one lights up
// however the places nest (a folder's card in its pane).

export type FileDropStore = ReturnType<typeof createFileDropStore>;

export function createFileDropStore() {
  let over: string | null = null;
  const listeners = new Set<() => void>();
  return {
    over: () => over,
    set: (next: string | null): void => {
      if (next === over) return;
      over = next;
      for (const listener of listeners) listener();
    },
    subscribe: (listener: () => void): (() => void) => {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
  };
}
