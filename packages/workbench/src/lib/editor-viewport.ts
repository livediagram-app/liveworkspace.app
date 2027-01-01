// The box the editor's chrome lays out in (docs/specs/007-editor/split-view.md "How the editor fits
// in its pane"): the window, or, with a side by side split, the editor's pane. Chrome that sizes
// itself to the room it has asks here rather than reading the window, so it fits whichever.

export const EDITOR_VIEWPORT_ATTR = 'data-editor-viewport';

/** Sent on `window` once the split's frame has laid the editor's pane out at a new place or width. */
export const EDITOR_VIEWPORT_EVENT = 'editor-viewport-change';

/** Calls `measure` when the editor's box may have changed: on a window resize, and once a split's pane has taken its
 *  new place. A resize alone is too early in a split: its listeners run before the frame has moved the pane, and a
 *  pane that moves without changing size is heard by no ResizeObserver. Returns what stops it. */
export function watchEditorViewport(measure: () => void): () => void {
  window.addEventListener('resize', measure);
  window.addEventListener(EDITOR_VIEWPORT_EVENT, measure);
  return () => {
    window.removeEventListener('resize', measure);
    window.removeEventListener(EDITOR_VIEWPORT_EVENT, measure);
  };
}

type EditorViewportBox = { left: number; width: number; element: HTMLElement | null };

export function editorViewportOf(node: Element | null): EditorViewportBox {
  const element = node?.closest<HTMLElement>(`[${EDITOR_VIEWPORT_ATTR}]`) ?? null;
  // The pane only bounds the chrome while it is a split's pane (it carries the attribute's value).
  if (element && element.getAttribute(EDITOR_VIEWPORT_ATTR) === 'pane') {
    const rect = element.getBoundingClientRect();
    return { left: rect.left, width: rect.width, element };
  }
  return { left: 0, width: window.innerWidth, element };
}
