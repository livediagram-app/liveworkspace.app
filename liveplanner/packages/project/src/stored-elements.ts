// Everything a stored tab's elements need on the way in, in one call. Composed
// into migrateStoredTab (stored-tab.ts), which every stored-tab entry point runs.

import { dropUnturnableRotation } from '@liveworkspace/element-model/unturnable-rotation';
import { dropMalformedBends } from '@liveworkspace/element-model/malformed-bends';
import { dropMalformedIds } from './malformed-ids';
import { dropMalformedStyles } from '@liveworkspace/element-model/malformed-styles';
import { settleChartRows } from '@liveworkspace/element-model/malformed-chart-rows';
import { dropUnsafeColours } from '@liveworkspace/element-model/unsafe-colours';
import { dropRetiredKinds } from './retired-kinds';
import type { Element } from './index';

export function migrateStoredElements(elements: Element[]): Element[] {
  // The diagram kinds Plan has no are dropped first (./retired-kinds), over the whole list so an arrow pinned to
  // one is freed.
  return migrateStoredElementsUnsettled(dropRetiredKinds(elements));
}

/** The stored-element migrations that read one element at a time: for ONE element (normaliseElement), whose
 *  arrows' ends are not in its one-element list, so the retired-kinds drop, which frees them, runs only on the
 *  whole list. */
export function migrateStoredElementsUnsettled(elements: Element[]): Element[] {
  // Malformed styles, catalogue keys, bends and chart rows are settled first, so no later migration reads them.
  return dropUnsafeColours(
    dropUnturnableRotation(
      settleChartRows(dropMalformedBends(dropMalformedIds(dropMalformedStyles(elements)))),
    ),
  );
}
