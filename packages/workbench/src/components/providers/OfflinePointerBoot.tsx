'use client';

import { useEffect } from 'react';
import type { App } from '@liveworkspace/index-client';
import { startOfflinePointers } from '../../lib/offline-pointers';

// The app's Offline list, sent to the index as pointers for the Explorer on liveworkspace.app (lib/offline-pointers.ts,
// liveworkspace/docs/specs/004-index/one-explorer.md "Offline on liveworkspace.app"). Mounted once in each editor's root
// layout. Renders nothing.
export function OfflinePointerBoot({ app }: { app: App }) {
  useEffect(() => startOfflinePointers(app), [app]);
  return null;
}
