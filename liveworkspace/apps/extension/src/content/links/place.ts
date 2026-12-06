// Where a floating card or chip sits: under its anchor when it fits, above when it doesn't, always inside the window.
export type Box = { left: number; top: number; bottom: number; width: number };

export const GAP = 8;
export const EDGE = 8;

export function placeBelow(
  anchor: Box,
  size: { width: number; height: number },
  view: { width: number; height: number },
) {
  const left = Math.min(
    Math.max(EDGE, anchor.left),
    Math.max(EDGE, view.width - size.width - EDGE),
  );
  const below = anchor.bottom + GAP;
  const above = anchor.top - GAP - size.height;
  const top =
    below + size.height <= view.height - EDGE || above < EDGE
      ? Math.min(below, Math.max(EDGE, view.height - size.height - EDGE))
      : above;
  return { left: Math.round(left), top: Math.round(top) };
}

/** Above the anchor first (a chip by the caret mustn't cover the line being written below it), else below. */
export function placeAbove(
  anchor: Box,
  size: { width: number; height: number },
  view: { width: number; height: number },
) {
  const left = Math.min(
    Math.max(EDGE, anchor.left),
    Math.max(EDGE, view.width - size.width - EDGE),
  );
  const above = anchor.top - GAP - size.height;
  return { left: Math.round(left), top: Math.round(above >= EDGE ? above : anchor.bottom + GAP) };
}
