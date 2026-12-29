import {
  canvasSurface,
  renderElementsToSvg,
  withVariantColours,
  type Appearance,
  type Element,
  type Tab,
} from '@livedocuments/document';
import {
  createDiagramPreviews,
  PREVIEW_PADDING,
  previewLookKey,
  type DiagramPreview,
} from '@liveworkspace/workbench/components/palette/diagram-previews';
import { PAGE_PREVIEW_LOOK_FIELDS } from '@liveworkspace/workbench/components/palette/preview-look';
import { buildDrawnBoxed } from '@/lib/draw-commit';
import {
  createStockColourProjector,
  plainPaper,
  type PageView,
} from '@/lib/stock-colour-projector';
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
// Drawn in the active tab's look and the viewer's half, as the canvas draws it (EditorCanvasHost): the tab's theme
// and canvas, each colour the scheme painted redrawn in this viewer's appearance by the canvas's own stock-colour
// projector, on the backdrop the canvas paints. The person's remembered style (style memory) is left out: it is
// theirs, not the tile's.
//
// Cached by tile and look (the shared diagram-previews cache), so reopening the category, or turning back to a group,
// draws nothing again.

/** The tab fields a preview is drawn in: its scheme, canvas and type. */
export type PreviewLook = Pick<
  Tab,
  | 'theme'
  | 'backgroundColor'
  | 'backgroundPattern'
  | 'patternColor'
  | 'backgroundOpacity'
  | 'font'
  | 'finish'
  | 'defaultTextSize'
> & {
  // The tone of the page a tap lands on, where it has a fill of its own (the host gives the current page's): what
  // lands there is drawn for that page, not for the viewer's chrome (stock-colour-projector "PageView").
  pageTone?: string;
};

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
    previewTab(look, []),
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
  // The canvas's own surface, as the host projects the board on it; an element on a filled page is drawn for the page.
  const surface = canvasSurface(resolveViewBackdrop(look, appearance).backgroundColor);
  const placed = previewElements(action, look);
  // A fresh projector: it caches per board, and each preview is drawn once.
  const seen = createStockColourProjector()(
    placed,
    surface,
    themeViewMap(look.theme, appearance),
    onPage(placed, look),
    plainPaper(surface),
  );
  return renderElementsToSvg(previewTab(look, seen), {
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
  return look.pageTone ?? resolveViewBackdrop(look, appearance).backgroundColor;
}

// The page view of what lands on a page with a fill of its own (the canvas's usePageView for one page): each
// element's surface the page's, its theme colours in the half that matches the page, its labels read against the
// page's tone. None on the plain paper or off pages.
function onPage(elements: Element[], look: PreviewLook): PageView | undefined {
  const tone = look.pageTone;
  if (!tone) return undefined;
  const surface = canvasSurface(tone);
  return {
    surfaces: new Map(elements.map((el) => [el.id, surface])),
    maps: { light: themeViewMap(look.theme, 'light'), dark: themeViewMap(look.theme, 'dark') },
    tones: new Map(elements.map((el) => [el.id, tone])),
  };
}

/** A look's identity: two looks with the same key draw the same previews. */
export function lookKey(look: PreviewLook): string {
  return previewLookKey(look, PAGE_PREVIEW_LOOK_FIELDS);
}

/** Empties the preview cache (tests). */
export function clearDiagramPreviews(): void {
  previews.clear();
}

function previewTab({ pageTone: _page, ...look }: Partial<PreviewLook>, elements: Element[]): Tab {
  return { ...look, id: 'diagram-preview', name: '', elements };
}
