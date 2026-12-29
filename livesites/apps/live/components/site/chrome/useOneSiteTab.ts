'use client';
// One site, one tab (docs/specs/004-interface-design/site-editor.md "One site, one tab"): livesites has no tab bar, so
// an item that came with several tabs (an import, an older site, an agent) opens on its first site tab and stays there.
// The others are kept, untouched, and readable through Export and the API.
import { useEffect } from 'react';
import { useEditorContext } from '@/app/design/[id]/EditorContext';
import { useSelectTab } from '@/app/design/[id]/useSelectTab';

/** The tab a livesites item shows: its first with a site, else its first. */
export function siteTabOf<T extends { id: string; site?: unknown }>(
  tabs: readonly T[],
): T | undefined {
  return tabs.find((t) => t.site) ?? tabs[0];
}

export function useOneSiteTab(): void {
  const ctx = useEditorContext();
  const selectTab = useSelectTab();
  const { hydrated, tabs, activeId } = ctx;
  const target = siteTabOf(tabs)?.id;
  useEffect(() => {
    if (!hydrated || tabs.length < 2 || !target || target === activeId) return;
    selectTab(target);
  }, [hydrated, tabs.length, target, activeId, selectTab]);
}
