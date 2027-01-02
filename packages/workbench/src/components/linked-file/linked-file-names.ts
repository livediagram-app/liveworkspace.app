// What each linked file on the page is called now, for the name an element is read out by (liveworkspace/docs/specs/
// 004-index/linked-files.md "What the element keeps"). The element's own face says it once it has read the file, so an
// editor's element wrapper loads none of that reading: this is a few lines, and the rest stays in the face's chunk.
import { useSyncExternalStore } from 'react';
import { linkedFileIn } from '@liveworkspace/element-model/linked-file';

const names = new Map<string, string>();
const listeners = new Set<() => void>();
const nothing = () => {};
const watch = (onChange: () => void) => {
  listeners.add(onChange);
  return () => void listeners.delete(onChange);
};
const unwatched = () => nothing;

/** What a file is called, as this reader has it, or null when it is not theirs to read (any more). */
export function tellLinkedFileName(id: string, name: string | null): void {
  if ((names.get(id) ?? null) === name) return;
  if (name === null) names.delete(id);
  else names.set(id, name);
  for (const listener of [...listeners]) listener();
}

/** The element as it is to be named: one showing a file carries the file's name of now. Any other element as it is. */
export function useNamedByFile<E extends object>(element: E): E {
  const file = linkedFileIn(element);
  const name = useSyncExternalStore(
    file ? watch : unwatched,
    () => (file && names.get(file.id)) ?? null,
    () => null,
  );
  return file && name !== null && name !== file.name
    ? { ...element, linkedFile: { ...file, name } }
    : element;
}
