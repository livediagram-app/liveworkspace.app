// The active tab's site and the one way to change it (docs/specs/030-site/site-model.md "Where it lives"): every edit
// is a function of the site, committed through the editor's commit choke point, so it is one undo step, is saved, and
// reaches everyone in the room as the tab's site steps.
import { useCallback } from 'react';
import type { Tab } from '@livesites/design';
import type { Site } from '@livesites/design/site';
import { useOptionalEditorContext } from '@/app/site/[id]/EditorContext';

export type SiteApi = {
  site: Site | null;
  tabId: string | null;
  /** Whether this session may change the site (an Editor; share-roles table in site-model.md). */
  canEdit: boolean;
  /** Apply `fn` to the site as one undoable change. Returns nothing; `fn` returning the same site changes nothing. */
  commit: (fn: (site: Site) => Site) => void;
  /** Put a whole site on the tab (Start a Site), or take it off (null). */
  replace: (site: Site | null) => void;
};

/** The tabs with `fn` applied to `tabId`'s site; that tab is the same object when `fn` changes nothing. */
export const editTabSite = (tabs: Tab[], tabId: string, fn: (site: Site) => Site): Tab[] =>
  tabs.map((t) => {
    if (t.id !== tabId || !t.site) return t;
    const next = fn(t.site);
    return next === t.site ? t : { ...t, site: next };
  });

export function useSite(): SiteApi {
  const ctx = useOptionalEditorContext();
  const tab = ctx?.activeTab;
  const commitTabs = ctx?.commitTabs;
  const tabId = tab?.id ?? null;
  const commit = useCallback(
    (fn: (site: Site) => Site) => {
      if (!commitTabs || !tabId) return;
      commitTabs((ts) => editTabSite(ts, tabId, fn));
    },
    [commitTabs, tabId],
  );
  const replace = useCallback(
    (site: Site | null) => {
      if (!commitTabs || !tabId) return;
      commitTabs((ts) =>
        ts.map((t) => {
          if (t.id !== tabId) return t;
          if (site) return { ...t, site };
          const { site: _gone, ...rest } = t;
          return rest;
        }),
      );
    },
    [commitTabs, tabId],
  );
  return {
    site: tab?.site ?? null,
    tabId,
    // An Editor's alone (share-roles table in site-model.md): the session's level, never isReadOnly by itself, which a
    // Participant also has. The room refuses a site op from anyone else (room-op-gate's tab-meta rule).
    canEdit: !!ctx && ctx.can.level === 'edit' && !ctx.isReadOnly,
    commit,
    replace,
  };
}
