'use client';

// The person's plans, for the editor's pickers that name another plan (Add to Project, a link to a plan, search).
// They are the index's (liveworkspace/docs/specs/004-index/one-explorer-contracts.md): one page of liveplanner items, read once the
// open plan has loaded and the browser is idle, so it never joins the open's requests. `refresh` reads it again
// after this editor changed it (a tab moved to another plan).

import { useEffect, useState } from 'react';
import { itemScopeOf, type Item, type ItemScope } from '@liveworkspace/index-client';
import type { ProjectListItem } from '@/lib/api-client';
import { indexClient } from '@liveworkspace/workbench/lib/index-client';
import { listedSpaceId } from '@liveworkspace/ui/own-space';

// One page: the pickers show the most recent few, and search filters what is here.
const PLAN_LIST_LIMIT = 100;
// Waits at most this long for an idle moment.
const IDLE_TIMEOUT_MS = 4_000;

function planListItem(item: Item): ProjectListItem {
  return {
    id: item.id,
    name: item.title,
    folderId: item.folderId,
    savedAt: item.updatedAt,
    shareCode: item.sharedVia,
    ownerId: item.ownerId,
    teamId: listedSpaceId(item),
    createdAt: item.createdAt,
  };
}

// The person's live plans.
async function fetchPlanList(): Promise<ProjectListItem[]> {
  const page = await indexClient.listItems({ app: 'liveplanner', limit: PLAN_LIST_LIMIT });
  return page.items.filter((item) => item.trashedAt === null).map(planListItem);
}

function whenIdle(run: () => void): () => void {
  if (typeof window.requestIdleCallback === 'function') {
    const handle = window.requestIdleCallback(run, { timeout: IDLE_TIMEOUT_MS });
    return () => window.cancelIdleCallback(handle);
  }
  const handle = window.setTimeout(run, 1);
  return () => window.clearTimeout(handle);
}

// `enabled` once the plan has loaded for a person (not a workbench, not before hydration).
export function usePlanList(
  enabled: boolean,
  ownerId: string,
): {
  projectList: ProjectListItem[];
  refreshProjectList: () => void;
} {
  const [projectList, setProjectList] = useState<ProjectListItem[]>([]);
  const [generation, setGeneration] = useState(0);
  useEffect(() => {
    if (!enabled) return;
    let live = true;
    const cancel = whenIdle(() => {
      fetchPlanList()
        .then((list) => {
          if (live) setProjectList(list);
        })
        // A failed read leaves the pickers as they were; the next refresh asks again.
        .catch(() => {});
    });
    return () => {
      live = false;
      cancel();
    };
  }, [enabled, ownerId, generation]);
  return { projectList, refreshProjectList: () => setGeneration((g) => g + 1) };
}

// This plan's space (docs/specs/026-plan/item-types.md "The same space"): its row in `list` when it is there, else
// its index item read once (a plan opened through a link, or past the list's first page). Null while unknown or when
// the index won't say, so a picker keeping to the space offers nothing beyond this plan.
export function usePlanScope(
  enabled: boolean,
  projectId: string | undefined,
  list: readonly ProjectListItem[],
): ItemScope | null {
  const row = projectId ? list.find((p) => p.id === projectId) : undefined;
  const [read, setRead] = useState<{ id: string; scope: ItemScope | null } | null>(null);
  // Asked only once the list has come and this plan is not on it.
  const ask = enabled && !!projectId && list.length > 0 && !row;
  useEffect(() => {
    if (!ask || !projectId) return;
    let live = true;
    indexClient
      .getItem(projectId)
      .then(({ item }) => {
        if (live)
          setRead({ id: projectId, scope: itemScopeOf({ ...item, teamId: listedSpaceId(item) }) });
      })
      .catch(() => {
        if (live) setRead({ id: projectId, scope: null });
      });
    return () => {
      live = false;
    };
  }, [ask, projectId]);
  if (!enabled || !projectId) return null;
  if (row) return itemScopeOf(row);
  return read?.id === projectId ? read.scope : null;
}
