'use client';

// A link to one of a card's threads (#item=…&thread=…) shows the card's tab that holds it (docs/specs/026-plan/items.md
// "A link"): the thread's Comments field may be on any tab. Once the threads are read, since the card opens before
// them; CardThreads on that tab then opens the thread, brings it into view and lets the focus go.
import { useEffect, useEffectEvent } from 'react';
import { threadFieldOn, type Item, type ItemTypeDef } from '@liveplanner/items';
import { useCardThreadsContext } from './CardThreadsContext';

export function useFocusedThreadTab(
  item: Item,
  type: ItemTypeDef,
  tabOf: (field: string) => string | null,
  show: (tabId: string) => void,
): void {
  const threads = useCardThreadsContext()?.threads;
  const focused = threads?.focused ?? null;
  const thread = focused ? threads?.threadsOf(item.id).find((t) => t.id === focused) : undefined;
  const field = thread ? threadFieldOn(thread, type) : null;
  const showFieldTab = useEffectEvent((of: string) => {
    const tab = tabOf(of);
    if (tab) show(tab);
  });
  useEffect(() => {
    if (field) showFieldTab(field);
  }, [field]);
}
