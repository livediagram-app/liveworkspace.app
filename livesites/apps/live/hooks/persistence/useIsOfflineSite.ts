'use client';

import { useEffect, useState } from 'react';
import { isOfflineId, isOfflineIdSync, subscribeOfflineIds } from '@/lib/offline/offline-store';

// Offline Mode (docs/specs/006-site/offline-mode.md): reactive "is this site saved only in this
// browser?". Drives the Offline header badge and hides server-only actions
// (Share, send-tab-to-design). Seeds from the sync cache, warm once the
// design has loaded through the offline dispatch, and confirms via the
// async check so a render before the cache loads still settles correctly, and again whenever the
// design joins or leaves the store.
export function useIsOfflineSite(siteId: string | null): boolean {
  const [offline, setOffline] = useState(() => (siteId ? isOfflineIdSync(siteId) : false));
  // No site is never offline: reset during render, not a frame later.
  const [checkedId, setCheckedId] = useState(siteId);
  if (siteId !== checkedId) {
    setCheckedId(siteId);
    if (!siteId) setOffline(false);
  }
  useEffect(() => {
    if (!siteId) return;
    let live = true;
    const check = () => void isOfflineId(siteId).then((v) => live && setOffline(v));
    check();
    // A conversion (Sync Site in place, Take Offline) flips it with no reload.
    const stop = subscribeOfflineIds((id) => {
      if (id === siteId) check();
    });
    return () => {
      live = false;
      stop();
    };
  }, [siteId]);
  return offline;
}
