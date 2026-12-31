// Align and Distribute on a document's canvas (liveworkspace/docs/specs/011-workbench/align-and-distribute.md): what
// holds still here and the box one element aligns to (the slide or infographic page under it). Pure. The actions, the
// menus, the keys and the commit are every editor's (@liveworkspace/workbench/lib/align-actions).
import type { AlignRect } from '@liveworkspace/workbench/lib/align-actions';
import {
  drawnBounds,
  elementsOnLockedPages,
  isBoxed,
  pageAt,
  stackedElementIds,
  type Element,
  type ElementId,
  type LaidOutPage,
  type Layer,
} from '@livedocuments/document';
import { lockedElementIds } from '@liveworkspace/document-editor/lib/locked-element-ids';

/** What never moves: a locked element, everything on a locked layer or a locked page, and what a stack lays out. */
export function alignHeldIds(
  elements: Element[],
  layers: Layer[] | undefined,
  pages: readonly LaidOutPage[],
): Set<ElementId> {
  const held = lockedElementIds(elements, layers);
  for (const id of elementsOnLockedPages(elements, pages)) held.add(id);
  for (const id of stackedElementIds(elements)) held.add(id);
  return held;
}

/** The box one selected element aligns to: the page under its drawn centre (a slide, an infographic, an article
 *  page). Null off every page, and for an arrow. */
export function alignPageTarget(
  element: Element | undefined,
  pages: readonly LaidOutPage[],
): AlignRect | null {
  if (!element || !isBoxed(element) || pages.length === 0) return null;
  const b = drawnBounds(element);
  const page = pageAt(pages, { x: b.x + b.width / 2, y: b.y + b.height / 2 });
  return page ? page.rect : null;
}
