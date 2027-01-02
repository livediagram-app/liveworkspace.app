'use client';

// Where the page's uploads show (one-explorer.md "The uploads panel"): nothing until a file is added, then the panel, in
// the page's corner whichever folder or panel is open. An app mounts it beside its Explorer panel, not in it, so closing
// the Explorer never hides what is still on its way.

import { useSyncExternalStore } from 'react';
import { lazyPanel } from '@liveworkspace/ui/lazy-panel';
import { onUploadQueue, uploadQueue } from './door';

const UploadsPanel = lazyPanel('uploads', () =>
  import('./UploadsPanel').then((m) => m.UploadsPanel),
);

export function UploadsCorner({
  onManageFiles,
  floor,
}: {
  onManageFiles?: (teamId: string | null) => void;
  /** How tall the page's own bar at its foot is, for the panel to stand on. */
  floor?: string;
}) {
  const queue = useSyncExternalStore(onUploadQueue, uploadQueue, () => null);
  return queue ? <UploadsPanel queue={queue} onManageFiles={onManageFiles} floor={floor} /> : null;
}
