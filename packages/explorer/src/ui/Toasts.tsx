'use client';

// The Explorer's toasts: the one shared toast (@liveworkspace/ui/toast, liveworkspace/docs/specs/016-notifications/
// toasts.md), with the Explorer's short API kept for its callers: what a change did, a refusal said in words, and Undo
// for a move to the Trash. Every toast can be closed, and one with an action (Undo) stays EXPLORER_UNDO_TOAST_MS,
// shorter than the shared answer time (toasts.md "Timing"): moves and deletes come in runs.
//
// One stack per page: inside an editor (the Explorer panel) this provider hands its toasts to the editor's, so they
// share its stack, its notification list and its In-Editor Notifications setting. On its own page
// (liveworkspace.app/explorer) it is the page's, and every Explorer page shares one notification list.

import { useCallback, useMemo, type ReactNode } from 'react';
import {
  ToastProvider as SharedToastProvider,
  useToast as useSharedToast,
  type ToastTone,
} from '@liveworkspace/ui/toast';

type Tone = ToastTone;

export type ToastApi = {
  show: (
    text: string,
    options?: { tone?: Tone; action?: { label: string; run: () => void } },
  ) => void;
  error: (text: string) => void;
};

/** How long an Explorer toast with an action (Undo) stays up: half the shared answer time, so a run of moves or deletes
 *  never piles up over the list (Work Tracker 1628). Hovering, focusing or hiding the page still pauses it. */
export const EXPLORER_UNDO_TOAST_MS = 5_000;

/** The Explorer's notification list, one for all its pages and each person's own: its toasts name their files, which
 *  the next person to sign in on this browser is not shown. */
const explorerScope = (viewerId: string | null) => (viewerId ? `explorer:${viewerId}` : 'explorer');

export function useToast(): ToastApi {
  const toast = useSharedToast();
  return useMemo<ToastApi>(
    () => ({
      show: (text, options = {}) =>
        toast[options.tone ?? 'info'](text, {
          ...(options.action && {
            action: { label: options.action.label, onSelect: options.action.run },
            timeoutMs: EXPLORER_UNDO_TOAST_MS,
          }),
        }),
      error: (text) => toast.error(text),
    }),
    [toast],
  );
}

export function ToastProvider({
  viewerId = null,
  children,
}: {
  // Who the lists are for; an Explorer inside an editor hands its toasts to the editor's, so it needs none.
  viewerId?: string | null;
  children: ReactNode;
}) {
  const scope = useCallback(() => explorerScope(viewerId), [viewerId]);
  return <SharedToastProvider historyScope={scope}>{children}</SharedToastProvider>;
}
