'use client';

import { useMediaQuery } from '@liveworkspace/ui';
import { usePeopleSidebar } from '../shell/usePeopleSidebar';

/** Which layout there is room for beside the people sidebar (livemanage/docs/specs/007-editor/screens.md "Widths"). */
export type Band = 'phone' | 'tablet' | 'desktop' | 'wide';

export function useBand(): Band {
  const { open, sized, width } = usePeopleSidebar();
  // Settled, so dragging its edge doesn't swap the layout on every frame.
  const taken = Math.round(open ? sized.settledWidth : width);
  const tablet = useMediaQuery('(min-width: 640px)');
  const desktop = useMediaQuery(`(min-width: ${1100 + taken}px)`);
  const wide = useMediaQuery(`(min-width: ${2000 + taken}px)`);
  if (wide) return 'wide';
  if (desktop) return 'desktop';
  return tablet ? 'tablet' : 'phone';
}
