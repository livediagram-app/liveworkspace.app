'use client';

import { pagesOf } from '@livesites/design';
import { lazyPanel } from '@liveworkspace/ui/lazy-panel';
import { usePreloadWhileLoading } from '@liveworkspace/workbench/components/start/usePreloadWhileLoading';
import { useEditorContext } from '@/app/site/[id]/EditorContext';

// The empty-canvas card a Participant or Viewer sees on a tab with no site yet (liveworkspace/docs/specs/
// 011-workbench/first-edit.md): loaded only when one is shown, never on an Editor's first load.
const EmptyCanvasBanner = lazyPanel(
  'EmptyCanvasBanner',
  () => import('@/components/canvas/EmptyCanvasBanner').then((m) => m.EmptyCanvasBanner),
  { onFail: 'throw' },
);

// Fetched while the active tab loads (per-tab-storage.md "No blank gap before the start"), so the tab loader hands
// straight over to it.
const VIEWER_START = [EmptyCanvasBanner];

// What someone who cannot edit sees on a tab with no site yet: the empty-canvas card (new-site-route.md "The
// empty-canvas hint"). An Editor's is Start a Site (components/site/StartSiteDialog).
export function EditorStartPanels() {
  const ctx = useEditorContext();
  const { activeTab, activeTabLoadState } = ctx;
  const pages = pagesOf(activeTab);
  usePreloadWhileLoading(activeTabLoadState === 'loading', VIEWER_START);
  // A connected tab is empty but shows its own page (connected-tabs.md "How it looks"). A tab whose content has not
  // landed shows the tab loader, or its error card (per-tab-storage.md "No start over a loading tab").
  const shown =
    ctx.isReadOnly &&
    ctx.hydrated &&
    !ctx.activeTabConnected &&
    activeTabLoadState === 'ready' &&
    !ctx.zenMode &&
    !ctx.embedMode &&
    activeTab.elements.length === 0 &&
    pages.length <= 1 &&
    !pages[0]?.kind;
  if (!shown) return null;
  return <EmptyCanvasBanner key={activeTab.id} tabId={activeTab.id} tabName={activeTab.name} />;
}
