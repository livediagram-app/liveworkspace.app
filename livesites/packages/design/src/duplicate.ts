// Selection duplication (docs/specs/008-canvas/canvas-and-palette.md + docs/specs/008-canvas/arrow-to-arrow.md arrow-to-arrow): copy a set
// of elements with fresh ids, and arrows re-pinned to the copies. Split from
// factories.ts so that file stays purely the per-element creation
// factories; re-exported from ./index so the public surface is
// unchanged.

import { remapTabLinks } from '@liveworkspace/model-core/id-remap';
import { type CanvasComponent } from './components';

// Re-point tab and element links (and Tab Windows) after a whole file is copied with fresh tab ids.
export { remapTabLinks };

/** The library's mains in a copy of a whole site, the tab and element links on their elements re-pointed as the
 *  tabs' are: Detach and an edit session give each back to its element, so left alone they opened the ORIGINAL's
 *  tabs. */
export function remapComponentTabLinks(
  components: readonly CanvasComponent[],
  tabIdMap: ReadonlyMap<string, string>,
): CanvasComponent[] {
  return components.map((main) => ({
    ...main,
    elements: remapTabLinks(main.elements, tabIdMap),
  }));
}
