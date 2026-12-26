'use client';

// A field that saves on a pause in typing also saves as the page goes or is hidden (lib/page-leave.ts).
import { useEffect, useEffectEvent } from 'react';
import { onLeaveSave } from '../../lib/page-leave';

/** Registers `save`, which must do nothing when nothing waits, to run as the page goes. */
export function useSaveOnLeave(save: () => void): void {
  const onLeave = useEffectEvent(save);
  useEffect(() => onLeaveSave(() => onLeave()), []);
}
