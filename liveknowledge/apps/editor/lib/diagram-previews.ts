import {
  canvasSurface,
  renderElementsToSvg,
  withVariantColours,
  type Appearance,
  type Element,
  type Tab,
} from '@liveknowledge/document';
import {
  createDiagramPreviews,
  PREVIEW_PADDING,
  previewLookKey,
  type DiagramPreview,
} from '@liveworkspace/workbench/components/palette/diagram-previews';
import { buildDrawnBoxed } from '@/lib/draw-commit';
import { createStockColourProjector, plainPaper } from '@/lib/stock-colour-projector';
import { elementsInTheme } from '@/lib/knowledge-style/styled-elements';
import { themeViewMap } from '@/lib/themes';
import { resolveViewBackdrop } from '@/lib/view-backdrop';
import type { PaletteTileDef } from '@/components/palette/tile-defs/types';

type PaletteTileAction = PaletteTileDef['action'];

// The Concepts gallery's previews (docs/specs/010-palette/palette-top-level-categories.md "Concepts is a gallery of
// previews", Work Tracker 1955): each card shows what its tile places, built by the same builder a tap on the canvas
// lands it with (draw-commit's buildDrawnBoxed, then the preset's own colours, as useShapeDrawing commits it) and drawn
// by the export's headless renderer (renderElementsToSvg). So a preview cannot drift from the result: change a
// builder's default rows, labels or colours and the card changes with it.
//
// Drawn as the canvas draws the page (EditorCanvasHost): built on the tab as stored (no theme of its own), then each
// colour it leaves unset taken from the knowledgebase's theme in this viewer's half (elementsInTheme) and redrawn by
// the canvas's own stock-colour projector, on the page's ground. The person's remembered style (style memory) is left out: it is
// theirs, not the tile's.
//
// Cached by tile and look (the shared diagram-previews cache), so reopening the category, or turning back to a group,
// draws nothing again.

/** What a preview is drawn in: the knowledgebase's theme (docs/specs/030-knowledgebase/page-surface.md
 *  "Knowledgebase Style": a tab has none of its own, so the host gives the style's) and the tab's type. The page's
 *  ground follows the viewer's half alone (view-backdrop), so no canvas field is read. */
export type PreviewLook = Pick<Tab, 'theme' | 'font' | 'finish' | 'defaultTextSize'>;

/** The fields a look is drawn in, and so its identity. */
export const PREVIEW_LOOK_FIELDS = [
  'theme',
  'font',
  'finish',
  'defaultTextSize',
] as const satisfies readonly (keyof PreviewLook)[];

export { PREVIEW_PADDING, type DiagramPreview };

/** Whether a tile's action places something a preview can draw: a shape (its kind and preset). */
export function hasDiagramPreview(action: PaletteTileAction): boolean {
  return action.type === 'shape';
}

/** What a tap on the canvas lands for this action on a tab in this look, at the origin. Empty for an action that
 *  places nothing drawable. */
export function previewElements(action: PaletteTileAction, look: PreviewLook): Element[] {
  if (action.type !== 'shape') return [];
  const placed = buildDrawnBoxed(
    {
      type: 'shape',
      kind: action.kind,
      ...(action.variant ? { variant: action.variant } : {}),
    },
    0,
    0,
    0,
    0,
    null,
    previewTab(storedLook(look), []),
  );
  return [placed.type === 'shape' ? withVariantColours(placed, action.variant) : placed];
}

/** The preview's picture: what the card draws, as an SVG document on the canvas this viewer sees. */
export function diagramPreviewSvg(
  action: PaletteTileAction,
  look: PreviewLook,
  appearance: Appearance,
): string {
  const paper = previewPaper(look, appearance);
  const surface = canvasSurface(paper);
  // A fresh projector: it caches per board, and each preview is drawn once.
  const seen = createStockColourProjector()(
    elementsInTheme(previewElements(action, look), look.theme, appearance),
    surface,
    themeViewMap(look.theme, appearance),
    undefined,
    plainPaper(surface),
  );
  return renderElementsToSvg(previewTab(storedLook(look), seen), {
    padding: PREVIEW_PADDING,
    background: paper,
  });
}

const previews = createDiagramPreviews<PaletteTileAction, PreviewLook, Appearance>({
  draw: (action, look, appearance) => ({
    svg: diagramPreviewSvg(action, look, appearance),
    paper: previewPaper(look, appearance),
  }),
  lookKey,
});

/** The preview of a tile's action, drawn once per tile, look and appearance and kept. */
export function diagramPreview(
  tileId: string,
  action: PaletteTileAction,
  look: PreviewLook,
  appearance: Appearance,
): DiagramPreview {
  return previews.preview(tileId, action, look, appearance);
}

/** The canvas colour this viewer sees the tab on, which a preview is drawn on. */
export function previewPaper(look: PreviewLook, appearance: Appearance): string {
  return resolveViewBackdrop(look, appearance).backgroundColor;
}

/** A look's identity: two looks with the same key draw the same previews. */
export function lookKey(look: PreviewLook): string {
  return previewLookKey(look, PREVIEW_LOOK_FIELDS);
}

/** Empties the preview cache (tests). */
export function clearDiagramPreviews(): void {
  previews.clear();
}

// The tab as stored: its type, and no theme (the knowledgebase's is applied as it is drawn).
function storedLook({ theme: _theme, ...stored }: PreviewLook): Partial<PreviewLook> {
  return stored;
}

function previewTab(look: Partial<PreviewLook>, elements: Element[]): Tab {
  return { ...look, id: 'diagram-preview', name: '', elements };
}
