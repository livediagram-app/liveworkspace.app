import {
  resolveStockColours,
  type ArrowElement,
  type CanvasSurface,
  type Element,
  type Layer,
} from '@livediagram/document';
import type { ThemeDefinition } from '@livediagram/document';
import type { PendingDraw } from '@/lib/draw-mode';
import { buildDressedDrawnArrow } from '@/lib/draw-commit';

// The preview's one id: the markers and the pass-behind mask the arrow renderer keys on it stay
// put for the whole drag.
const DRAWN_ARROW_PREVIEW_ID = 'drawn-arrow-preview';

// The line or arrow a draw gesture would land if released now, as the canvas would then show it
// (docs/specs/023-draw-mode/draw-mode.md "Shapes"): the commit's own builder and dressing, its
// stock colours (Draw mode's Ink) drawn in their version for the canvas, as the canvas draws them.
export function drawnArrowAsShown(
  intent: Extract<PendingDraw, { type: 'arrow' }>,
  startX: number,
  startY: number,
  endX: number,
  endY: number,
  board: {
    elements: Element[];
    layers?: Layer[];
    theme: ThemeDefinition;
    whiteboard: boolean;
    styleNewElement: <T extends Element>(el: T) => T;
    surface: CanvasSurface;
  },
): ArrowElement {
  // The layer's preview and the chrome's drop zones ask for the same arrow in one render: the second is the
  // first's build, so a move resolves the ends once.
  const key = [intent, startX, startY, endX, endY, ...Object.values(board)];
  if (lastBuild && sameKey(lastBuild.key, key)) return lastBuild.arrow;
  const landed = buildDressedDrawnArrow(
    intent,
    startX,
    startY,
    endX,
    endY,
    board,
    board.styleNewElement,
  );
  const arrow = { ...resolveStockColours(landed, board.surface), id: DRAWN_ARROW_PREVIEW_ID };
  lastBuild = { key, arrow };
  return arrow;
}

// The last arrow built and what it was built from (one entry: one drag at a time).
let lastBuild: { key: unknown[]; arrow: ArrowElement } | null = null;
const sameKey = (a: unknown[], b: unknown[]) =>
  a.length === b.length && a.every((v, i) => Object.is(v, b[i]));
