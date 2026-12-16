'use client';

// Which of the sidebar's views this session has, and the one showing (docs/specs/030-knowledgebase/sidebar-views.md
// "The switch"): Pages, Recent; the one last chosen in this browser, else Pages (a For You kept before Work Tracker
// 1893 removed it reads as Pages). Recent needs the whole knowledgebase and its room. Offline, an embed, or a link
// confined to one page, keeps the tree alone.
import { useCallback, useMemo } from 'react';
import { useEditorChrome } from '@/app/document/[id]/EditorContext';
import { useIsOfflineDocument } from '@/hooks/persistence/useIsOfflineDocument';
import {
  availableViews,
  shownView,
  sidebarViewStore,
  useSidebarViewState,
  type SidebarView,
} from '@/lib/knowledge/sidebar-view-store';
import { track } from '@/lib/telemetry';

export type SidebarViews = {
  views: readonly SidebarView[];
  view: SidebarView;
  setView: (view: SidebarView) => void;
};

const TOKEN: Record<SidebarView, string> = {
  pages: 'SidebarViewPages',
  recent: 'SidebarViewRecent',
};

export function useSidebarViews(): SidebarViews {
  const documentId = useEditorChrome((s) => s.documentId);
  const offline = useIsOfflineDocument(documentId);
  // A link confined to one page (its tab scope) sees that page alone.
  const outOfScope = useEditorChrome((s) => !!s.sessionTabScope);
  const embedded = useEditorChrome((s) => !!s.embedMode);
  const kept = useSidebarViewState(documentId);
  const views = useMemo<SidebarView[]>(
    () => availableViews({ recent: !!documentId && !offline && !outOfScope && !embedded }),
    [documentId, offline, outOfScope, embedded],
  );
  const view = shownView(kept.view, views);
  const setView = useCallback(
    (next: SidebarView) => {
      if (!documentId || next === view) return;
      track('UI', 'Changed', TOKEN[next]);
      sidebarViewStore.setView(documentId, next);
    },
    [documentId, view],
  );
  return useMemo(() => ({ views, view, setView }), [views, view, setView]);
}
