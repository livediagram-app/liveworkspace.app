'use client';

import { useEffect } from 'react';
import type { App } from '@liveworkspace/index-client';
import { OFFLINE_ACTION_PATH } from '@liveworkspace/explorer/offline-action';
import { startOfflinePointers } from '../../lib/offline-pointers';

// The app's Offline list, sent to the index as pointers for the Explorer on liveworkspace.app (lib/offline-pointers.ts,
// liveworkspace/docs/specs/004-index/one-explorer.md "Offline on liveworkspace.app"). Mounted once in each editor's root
// layout. Renders nothing. Not on the Offline action page, which sends the list itself once its action is done: the
// writer there would send the list as it was before the action, a second write for one action.
export function OfflinePointerBoot({ app }: { app: App }) {
  useEffect(() => {
    const path = window.location.pathname.replace(/\/+$/, '');
    if (path === OFFLINE_ACTION_PATH) return;
    return startOfflinePointers(app);
  }, [app]);
  return null;
}
