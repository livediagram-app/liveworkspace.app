// Bulk Create open beside the canvas (docs/specs/007-editor/bulk-create.md "2. Fields"): which template its view is
// on, and the columns of the data it holds, for the chips the canvas draws on connected elements. The view sets it
// while it is mounted (Tools draws it in another tree, the footer); the canvas reads it.
import { useSyncExternalStore } from 'react';

export type BulkCreateOpen = {
  tabId: string;
  templateId: string;
  // The columns of the data read, or null before any is.
  columns: readonly string[] | null;
  // The template element the view has picked (its row lit), if any.
  focusId: string | null;
};

let open: BulkCreateOpen | null = null;
const listeners = new Set<() => void>();

export function setBulkCreateOpen(next: BulkCreateOpen | null): void {
  if (
    next === open ||
    (next &&
      open &&
      next.tabId === open.tabId &&
      next.templateId === open.templateId &&
      next.columns === open.columns &&
      next.focusId === open.focusId)
  )
    return;
  open = next;
  for (const l of listeners) l();
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
};

export const bulkCreateOpen = (): BulkCreateOpen | null => open;

export function useBulkCreateOpen(): BulkCreateOpen | null {
  return useSyncExternalStore(subscribe, bulkCreateOpen, () => null);
}
