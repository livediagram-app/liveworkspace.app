'use client';

import { useEffect } from 'react';
import type { App } from '@liveworkspace/index-client';
import { startOfflineCarry } from '../../lib/offline-carry';

// Every door from this app's pages to the Explorer carries the app's Offline list along (lib/offline-carry.ts,
// liveworkspace/docs/specs/004-index/one-explorer.md "Offline comes along"). Mounted once in each editor's root layout.
// Renders nothing.
export function OfflineCarryBoot({ app }: { app: App }) {
  useEffect(() => startOfflineCarry(app), [app]);
  return null;
}
