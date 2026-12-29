'use client';

// The widget menu's Remove toasts (docs/specs/026-plan/board-widgets.md "The widget menu"), each keyed by what it took
// off, so it closes once that is back however it came back: its own Undo, the editor's Undo or Cmd/Ctrl-Z.
import { useEffect } from 'react';
import { useToast } from '@/hooks/ui/useToast';

export const widgetRemovedKey = (boardId: string, kind: string): string =>
  `widget-removed:${boardId}:${kind}`;
export const slotRemovedKey = (slotId: string): string => `slot-removed:${slotId}`;

// Close the Remove toast of each thing that is here now. Run again only when the set changes; closing a toast that
// is not up does nothing.
export function useCloseRemovedToasts(keys: readonly string[]): void {
  const toast = useToast();
  const joined = keys.join('\n');
  useEffect(() => {
    if (!joined) return;
    for (const key of joined.split('\n')) toast.dismissAction(key);
  }, [joined, toast]);
}
