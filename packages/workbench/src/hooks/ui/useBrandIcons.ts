import { useEffect, useSyncExternalStore } from 'react';

import {
  ensureBrandIcons,
  isBrandIconsLoaded,
  subscribeIconCatalogs,
} from '../../lib/icon-registry';

// Subscribes a component to the Brands marks' chunk (docs/specs/010-palette/brand-icons.md) and returns whether it
// has loaded. `load` says whether this surface needs the marks now and so fetches them: the Brands category, a Search
// with a query, a mark on the canvas. A surface that only reads them once someone else has (a palette listing the
// category) passes false, and re-renders when they land without ever fetching them itself, so an editor that never
// shows a brand never downloads one.
export function useBrandIcons(load: boolean): boolean {
  useEffect(() => {
    if (load) void ensureBrandIcons();
  }, [load]);
  return useSyncExternalStore(subscribeIconCatalogs, isBrandIconsLoaded, () => false);
}
