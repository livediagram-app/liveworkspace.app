'use client';

// Which of the sidebar's views this session has, and the one showing (docs/specs/030-knowledgebase/sidebar-views.md
// "The switch"): the one last chosen in this browser, else Pages. For You needs a person signed in, in the room; Recent
// the whole knowledgebase and its room. Offline, or a link confined to one page, keeps the tree alone.
import { useCallback, useMemo } from 'react';
import { useEditorChrome } from '@/app/document/[id]/EditorContext';
import { useIsOfflineDocument } from '@/hooks/persistence/useIsOfflineDocument';
import {
  sidebarViewStore,
  useSidebarViewState,
  type SidebarView,
} from '@/lib/knowledge/sidebar-view-store';
import { track } from '@/lib/telemetry';
import { useForYou, useForYouAvailable, type ForYou } from './useForYou';

export type SidebarViews = {
  views: readonly SidebarView[];
  view: SidebarView;
  setView: (view: SidebarView) => void;
  forYou: ForYou;
};

const TOKEN: Record<SidebarView, string> = {
  'for-you': 'SidebarViewForYou',
  pages: 'SidebarViewPages',
  recent: 'SidebarViewRecent',
};

export function useSidebarViews(): SidebarViews {
  const documentId = useEditorChrome((s) => s.documentId);
  const offline = useIsOfflineDocument(documentId);
  // A link confined to one page (its tab scope) sees that page alone.
  const outOfScope = useEditorChrome((s) => !!s.sessionTabScope);
  const embedded = useEditorChrome((s) => !!s.embedMode);
  const forYouAvailable = useForYouAvailable();
  const forYou = useForYou(forYouAvailable);
  const kept = useSidebarViewState(documentId);
  const views = useMemo<SidebarView[]>(() => {
    const recent = !!documentId && !offline && !outOfScope && !embedded;
    return [
      ...(forYouAvailable ? (['for-you'] as const) : []),
      'pages',
      ...(recent ? (['recent'] as const) : []),
    ];
  }, [documentId, offline, outOfScope, embedded, forYouAvailable]);
  const view = kept.view && views.includes(kept.view) ? kept.view : 'pages';
  const setView = useCallback(
    (next: SidebarView) => {
      if (!documentId || next === view) return;
      track('UI', 'Changed', TOKEN[next]);
      sidebarViewStore.setView(documentId, next);
    },
    [documentId, view],
  );
  return useMemo(() => ({ views, view, setView, forYou }), [views, view, setView, forYou]);
}
