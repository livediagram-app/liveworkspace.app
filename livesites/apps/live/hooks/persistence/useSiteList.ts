'use client';

// The person's sites, for the editor's pickers that name another site (Add to Design, a link to a site, search).
// They are the index's (liveworkspace/docs/specs/004-index/one-explorer-contracts.md): one page of livesites items, read once the
// open site has loaded and the browser is idle, so it never joins the open's requests. `refresh` reads it again
// after this editor changed it (a tab moved to another site).

import { useEffect, useState } from 'react';
import type { Item } from '@liveworkspace/index-client';
import type { SiteListItem } from '@/lib/api-client';
import { indexClient } from '@liveworkspace/workbench/lib/index-client';

// One page: the pickers show the most recent few, and search filters what is here.
const SITE_LIST_LIMIT = 100;
// Waits at most this long for an idle moment.
const IDLE_TIMEOUT_MS = 4_000;

function siteListItem(item: Item): SiteListItem {
  return {
    id: item.id,
    name: item.title,
    folderId: item.folderId,
    savedAt: item.updatedAt,
    shareCode: item.sharedVia,
    ownerId: item.ownerId,
    createdAt: item.createdAt,
  };
}

// The person's live sites.
async function fetchSiteList(): Promise<SiteListItem[]> {
  const page = await indexClient.listItems({ app: 'livesites', limit: SITE_LIST_LIMIT });
  return page.items.filter((item) => item.trashedAt === null).map(siteListItem);
}

function whenIdle(run: () => void): () => void {
  if (typeof window.requestIdleCallback === 'function') {
    const handle = window.requestIdleCallback(run, { timeout: IDLE_TIMEOUT_MS });
    return () => window.cancelIdleCallback(handle);
  }
  const handle = window.setTimeout(run, 1);
  return () => window.clearTimeout(handle);
}

// `enabled` once the site has loaded for a person (not a workbench, not before hydration).
export function useSiteList(
  enabled: boolean,
  ownerId: string,
): {
  siteList: SiteListItem[];
  refreshSiteList: () => void;
} {
  const [siteList, setSiteList] = useState<SiteListItem[]>([]);
  const [generation, setGeneration] = useState(0);
  useEffect(() => {
    if (!enabled) return;
    let live = true;
    const cancel = whenIdle(() => {
      fetchSiteList()
        .then((list) => {
          if (live) setSiteList(list);
        })
        // A failed read leaves the pickers as they were; the next refresh asks again.
        .catch(() => {});
    });
    return () => {
      live = false;
      cancel();
    };
  }, [enabled, ownerId, generation]);
  return { siteList, refreshSiteList: () => setGeneration((g) => g + 1) };
}
