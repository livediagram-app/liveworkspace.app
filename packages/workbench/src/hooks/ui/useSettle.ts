'use client';

import { useEffect, useEffectEvent } from 'react';
import { registerSettle } from '../../lib/settle';

/** While `open`, registers `settle` (lib/settle.ts) as how a dialog puts its unsaved words into the item. */
export function useSettle(settle: () => string | void, open = true): void {
  const onSettle = useEffectEvent(settle);
  useEffect(() => (open ? registerSettle(() => onSettle()) : undefined), [open]);
}
