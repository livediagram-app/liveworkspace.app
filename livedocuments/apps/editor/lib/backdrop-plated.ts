// Which texts have a plate under them now (docs/specs/011-theme/page-designs.md "Backdrop per text box"), as the
// canvas's page design views worked it out, so the Quick Style bar's Backdrop button can say what is on the page while
// a text follows the guard. A small store: the canvas publishes once per settled change, and only the bar reads it.
import { useSyncExternalStore } from 'react';
import type { PageDesignView } from './page-design-views';

const NONE: ReadonlySet<string> = new Set();
let plated: ReadonlySet<string> = NONE;
const listeners = new Set<() => void>();
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

/** The plated texts across the drawn pages' views; a change only when the set differs. */
export function publishPlated(views: Iterable<PageDesignView>): void {
  const next = new Set<string>();
  for (const view of views) for (const id of view.plated) next.add(id);
  if (next.size === plated.size && [...next].every((id) => plated.has(id))) return;
  plated = next.size === 0 ? NONE : next;
  for (const listener of listeners) listener();
}

/** The ids of the texts with a plate under them now. */
export function usePlatedTexts(): ReadonlySet<string> {
  return useSyncExternalStore(
    subscribe,
    () => plated,
    () => NONE,
  );
}
