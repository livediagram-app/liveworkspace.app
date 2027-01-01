'use client';

// Edit Layout's bar on Home's own page (one-explorer.md "Edit layout", Work Tracker 2197): on the heading's line while
// Home has one, else the first row of the layout. It alone follows the slot, so the dashboard never draws again for it.
// The editors' panel draws LayoutBar itself, in its own header's slot.

import type { ComponentProps } from 'react';
import { useHomeLayoutSlot } from './home-layout-slot';
import { LayoutBar } from './LayoutBar';

export function HomeLayoutBar(props: Omit<ComponentProps<typeof LayoutBar>, 'slot'>) {
  return <LayoutBar {...props} slot={useHomeLayoutSlot()} />;
}
