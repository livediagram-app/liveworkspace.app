'use client';

import { useCallback } from 'react';
import { startTypedTransition } from '../../lib/view-transition';

// Off a phone, Tools' list and a tool are two panels, not one that morphs (Thomas, 2026-12-18: going from Tools to Timer
// was "very jarring"; liveworkspace/docs/specs/004-index/footer-tools-menu.md "Motion"): the one showing fades out as
// the other fades in, with no slide and no change of size between them, as a React View Transition of this type
// (styles/tools-swap.css). Only with Tools on screen and off a phone; under reduced motion the change just happens.
export const TOOLS_SWAP_TRANSITION = 'tools-swap';

export const TOOLS_SWAP_UPDATE = {
  [TOOLS_SWAP_TRANSITION]: TOOLS_SWAP_TRANSITION,
  default: 'none',
};

export function useToolsCrossFade(open: boolean, phone: boolean): (change: () => void) => void {
  return useCallback(
    (change: () => void) => {
      if (!open || phone) return change();
      startTypedTransition(TOOLS_SWAP_TRANSITION, change);
    },
    [open, phone],
  );
}
