'use client';

import { useSyncExternalStore } from 'react';
import type { ComponentLibrary } from '@livedesign/design';
import { componentRegistry, subscribeComponentRegistry } from '@/lib/component-registry';

/** The open design's component library (lib/component-registry.ts), re-rendering on each change, for a drawing made
 *  by the export renderer: an instance is drawn again when its main arrives or is edited. */
export function useComponentRegistry(): ComponentLibrary | null {
  return useSyncExternalStore(subscribeComponentRegistry, componentRegistry, () => null);
}
