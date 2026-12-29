'use client';
// Typing into a Design panel field (docs/specs/004-interface-design/site-editor.md "Design panel"): the canvas follows
// every keystroke, as every editor's inspector does, and the whole edit of one field is one undo step. The first
// change marks the undo step (markCheckpoint); each keystroke then changes the present only (tickTabs), which saves
// and reaches the room as any change does; the edit ends when the field does (blur, Enter or a new selection). An
// edit that ends where it began takes its step back (cancelToCheckpoint), so focusing a field and leaving it is no
// step, and Escape puts the field back the same way.
import { useMemo } from 'react';
import type { Site } from '@livesites/design/site';
import type { Tab } from '@livesites/design';
import { useOptionalEditorContext } from '@/app/design/[id]/EditorContext';

/** The one field being typed into, across the panel: a second field starting ends the first. */
let session: { key: string; tabId: string } | null = null;

export type LiveSiteEdit = {
  /** Apply `fn` live as part of the edit named `key` (a field: node, setting and breakpoint). */
  change: (key: string, fn: (site: Site) => Site) => void;
  /** End the edit `key`; `unchanged` takes its undo step back. */
  end: (key: string, unchanged: boolean) => void;
  /** Put the site back as it was before the edit `key` began (Escape). */
  cancel: (key: string) => void;
};

/** What a live edit needs from the editor's history: the active tab, a change to the present only, and the undo step's
 *  mark and its taking back. */
export type LiveEditHistory = {
  tabId: string | null;
  tickTabs?: (fn: (tabs: Tab[]) => Tab[]) => void;
  markCheckpoint?: () => void;
  cancelToCheckpoint?: () => void;
};

/** The live edit over a history (the hook's body, apart so it is tested without React). */
export function makeLiveSiteEdit({
  tabId,
  tickTabs,
  markCheckpoint,
  cancelToCheckpoint,
}: LiveEditHistory): LiveSiteEdit {
  const finish = (unchanged: boolean) => {
    session = null;
    if (unchanged) cancelToCheckpoint?.();
  };
  return {
    change(key, fn) {
      if (!tickTabs || !markCheckpoint || !tabId) return;
      // Another field, or another tab, began typing: that edit is over and stays one step.
      if (session && (session.key !== key || session.tabId !== tabId)) session = null;
      if (!session) {
        markCheckpoint();
        session = { key, tabId };
      }
      tickTabs((ts) =>
        ts.map((t) => {
          if (t.id !== tabId || !t.site) return t;
          const next = fn(t.site);
          return next === t.site ? t : { ...t, site: next };
        }),
      );
    },
    end(key, unchanged) {
      if (session?.key === key) finish(unchanged);
    },
    cancel(key) {
      if (session?.key === key) finish(true);
    },
  };
}

export function useLiveSiteEdit(): LiveSiteEdit {
  const ctx = useOptionalEditorContext();
  const tabId = ctx?.activeTab?.id ?? null;
  const tickTabs = ctx?.tickTabs;
  const markCheckpoint = ctx?.markCheckpoint;
  const cancelToCheckpoint = ctx?.cancelToCheckpoint;
  return useMemo(
    () => makeLiveSiteEdit({ tabId, tickTabs, markCheckpoint, cancelToCheckpoint }),
    [tickTabs, markCheckpoint, cancelToCheckpoint, tabId],
  );
}

/** Test seam. */
export function resetLiveSiteEditForTests(): void {
  session = null;
}
