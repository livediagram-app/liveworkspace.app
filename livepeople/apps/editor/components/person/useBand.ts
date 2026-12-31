'use client';

import { useMediaQuery } from '@liveworkspace/ui';

/** Which layout there is room for (livepeople/docs/specs/007-editor/screens.md "Widths"). */
export type Band = 'phone' | 'tablet' | 'desktop' | 'wide';

export function useBand(): Band {
  const tablet = useMediaQuery('(min-width: 640px)');
  const desktop = useMediaQuery('(min-width: 1100px)');
  const wide = useMediaQuery('(min-width: 2000px)');
  if (wide) return 'wide';
  if (desktop) return 'desktop';
  return tablet ? 'tablet' : 'phone';
}
