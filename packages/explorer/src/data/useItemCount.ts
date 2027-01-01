'use client';

// How many items the person has in every space they are in (My Work and each team, each item once), for Home's hero
// pill ("12 plans"): counted by the index up to the most
// a page holds, beside Most Used and Recent's read (`mine`, data/homeReads.ts), so the hero adds no request of its own.
// Only while the hero shows, and again after a change reloads the lists (`epoch`) or a return to the page (`returns`). Past the cap it says so
// (`more`), and the pill reads "200+ plans" rather than counting every item.

import { useEffect, useState } from 'react';
import { LIST_LIMIT_MAX, type App, type IndexClient } from '@liveworkspace/index-client';
import { isAbort } from './errors';
import { readMineCount } from './homeReads';

export type ItemCount = { count: number; more: boolean };

export function useItemCount(
  client: IndexClient,
  enabled: boolean,
  epoch: number,
  // One app's items alone (the header's Which apps), or every app's.
  only: App | null = null,
  // Bumped to count again quietly (ExplorerContextValue.returns).
  returns = 0,
): ItemCount | undefined {
  const scope = only ?? 'all';
  const [state, setState] = useState<{ scope: string; value: ItemCount | undefined } | null>(null);
  useEffect(() => {
    if (!enabled) return;
    const controller = new AbortController();
    // Counted by the index beside Most Used and Recent's read when Home asks both at once (homeReads.ts).
    readMineCount(client, LIST_LIMIT_MAX, controller.signal, only)
      .then((value) => setState({ scope: only ?? 'all', value }))
      .catch((e: unknown) => {
        // A count that failed to load has nothing to tell: the pill stays away.
        if (!isAbort(e)) setState({ scope: only ?? 'all', value: undefined });
      });
    return () => controller.abort();
  }, [client, enabled, epoch, only, returns]);
  // Never "0" while one loads, and never another scope's count. After a reload the last count stays up until the new
  // one lands, so the pill never blinks.
  return state?.scope === scope ? state.value : undefined;
}
