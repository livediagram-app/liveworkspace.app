// The open site's component library for code with no React context to read it from (docs/specs/009-elements/
// components.md "Exports, thumbnails and agents"): the exporters (PNG, SVG, PDF), the tab drawings the split view and a
// thumbnail paint, and the clipboard. The editor's library hook publishes each change here; with nothing published
// (no site open, or a page outside the editor) every instance draws as missing.
import {
  expandInstances,
  libraryLookup,
  type ComponentLibrary,
  type ComponentLookup,
  type Element,
} from '@livesites/design';

let library: ComponentLibrary | null = null;
const listeners = new Set<() => void>();

/** Publishes the open site's library (null when the site closes). */
export function setComponentRegistry(next: ComponentLibrary | null): void {
  if (library === next) return;
  library = next;
  for (const l of listeners) l();
}

/** Calls `listener` on each change of the open site's library; answers its unsubscribe. */
export function subscribeComponentRegistry(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** The open site's library, or null. */
export function componentRegistry(): ComponentLibrary | null {
  return library;
}

/** Finds a main in the open site's library. */
export const registryLookup: ComponentLookup = (id) => library?.get(id);

/** A tab (or anything with elements) with its instances expanded against the open site's library, or a given one;
 *  itself when it holds no instance. */
export function expandForExport<T extends { elements: Element[] }>(
  tab: T,
  lookup: ComponentLookup = library ? libraryLookup(library) : registryLookup,
): T {
  return expandInstances(tab, lookup);
}
