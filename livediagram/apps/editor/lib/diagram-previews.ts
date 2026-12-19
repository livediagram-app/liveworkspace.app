import {
  canvasSurface,
  elementAsSeen,
  renderElementsToSvg,
  withVariantColours,
  type Appearance,
  type Element,
  type Tab,
} from '@livediagram/document';
import { buildDrawnBoxed, buildDrawnComponent } from '@/lib/draw-commit';
import { grownPreviewSample } from '@/lib/diagram-preview-samples';
import { getTheme, resolveTabBackdrop, themeViewMap } from '@/lib/themes';
import type { PaletteTileDef } from '@/components/palette/tile-defs/types';

type PaletteTileAction = PaletteTileDef['action'];

// The Diagrams gallery's previews (docs/specs/010-palette/palette-top-level-categories.md "Diagrams", Work Tracker
// 1922): each card shows what its tile places, built by the same builders a tap on the canvas lands it with
// (draw-commit's buildDrawnBoxed and buildDrawnComponent, then the preset's own colours, as useShapeDrawing commits it)
// and drawn by the export's headless renderer (renderElementsToSvg). So a preview cannot drift from the result: change
// a builder's default rows, labels or colours and the card changes with it.
//
// Drawn in the active tab's look and the viewer's half, as the canvas draws it (EditorCanvasHost): the tab's theme
// and canvas, each colour the scheme painted redrawn in this viewer's appearance, on the backdrop the canvas paints.
// The person's remembered style (style memory) is left out: it is theirs, not the tile's.
//
// A tile that places the first node of a structure (Mind Node, Org Chart, Flowchart) shows a few nodes grown from it
// by the editor's own growth (diagram-preview-samples, Work Tracker 1958), so its card is not one lone box.
//
// Cached by tile and look, so reopening the category, or turning back to a group, draws nothing again.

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
>;

// The canvas units around what is drawn: a hairline of canvas, so the diagram fills its card's plate and its labels
// are drawn as big as the plate allows.
export const PREVIEW_PADDING = 6;

// A big picture this much wider than tall (a row of chevrons, a timeline) is a strip: its card takes a row of its own,
// so its labels read at twice the size. A small one (a mind node, an org card) reads at half a row already.
const WIDE_ASPECT = 2.5;
const WIDE_MIN_UNITS = 480;

/** Whether a tile's action places something a preview can draw: a shape (its kind and preset) or a component. */
export function hasDiagramPreview(action: PaletteTileAction): boolean {
  return action.type === 'shape' || action.type === 'component';
}

/** What a tap on the canvas lands for this action on a tab in this look, at the origin. Empty for an action that
 *  places nothing drawable. */
export function placedPreviewElements(action: PaletteTileAction, look: PreviewLook): Element[] {
  const tab = previewTab(look, []);
  if (action.type === 'component') {
    return [buildDrawnComponent(action.kind, 0, 0, 0, 0, getTheme(tab.theme))];
  }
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
    tab,
  );
  return [placed.type === 'shape' ? withVariantColours(placed, action.variant) : placed];
}

/** What the card draws: what a tap places, grown into a small sample when that is the first node of a structure. */
export function previewElements(action: PaletteTileAction, look: PreviewLook): Element[] {
  const placed = placedPreviewElements(action, look);
  return grownPreviewSample(action, placed, previewTab(look, [])) ?? placed;
}

/** The preview's picture: what the card draws, as an SVG document on the canvas this viewer sees. */
export function diagramPreviewSvg(
  action: PaletteTileAction,
  look: PreviewLook,
  appearance: Appearance,
): string {
  const placed = previewElements(action, look);
  const drawn = previewPaper(look, appearance);
  const surface = canvasSurface(drawn);
  const map = themeViewMap(look.theme, appearance);
  const seen = placed.map((el) => elementAsSeen(el, surface, map));
  return renderElementsToSvg(previewTab(look, seen), {
    padding: PREVIEW_PADDING,
    background: drawn,
  });
}

/** A drawn preview: the picture as an image source, the canvas colour it is drawn on (the card's plate), and whether
 *  it is a strip (its card takes a row). */
export type DiagramPreview = { src: string; paper: string; wide: boolean };

const cache = new Map<string, DiagramPreview>();
// A preview is a few kilobytes; this many covers every Diagrams tile in both halves and several looks.
const CACHE_LIMIT = 120;

/** The preview of a tile's action, drawn once per tile, look and appearance and kept. */
export function diagramPreview(
  tileId: string,
  action: PaletteTileAction,
  look: PreviewLook,
  appearance: Appearance,
): DiagramPreview {
  const key = `${tileId}|${appearance}|${lookKey(look)}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const svg = diagramPreviewSvg(action, look, appearance);
  const preview = {
    src: `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`,
    paper: previewPaper(look, appearance),
    wide: isStrip(svg),
  };
  // The oldest out first, so a long session of theme changes never grows it past the limit.
  if (cache.size >= CACHE_LIMIT) cache.delete(cache.keys().next().value!);
  cache.set(key, preview);
  return preview;
}

/** The canvas colour this viewer sees the tab on, which a preview is drawn on. */
export function previewPaper(look: PreviewLook, appearance: Appearance): string {
  return resolveTabBackdrop(look, appearance).backgroundColor;
}

/** Empties the preview cache (tests). */
export function clearDiagramPreviews(): void {
  cache.clear();
}

/** A look's identity: two looks with the same key draw the same previews. */
export function lookKey(look: PreviewLook): string {
  return [
    look.theme,
    look.backgroundColor,
    look.backgroundPattern,
    look.patternColor,
    look.backgroundOpacity,
    look.font,
    look.finish,
    look.defaultTextSize,
  ]
    .map((v) => v ?? '')
    .join('|');
}

// Whether a drawn picture is a big strip, from its root's size (no size: not).
function isStrip(svg: string): boolean {
  const size = /^<svg[^>]*?\swidth="([\d.]+)"[^>]*?\sheight="([\d.]+)"/.exec(svg);
  if (!size) return false;
  const [width, height] = [Number(size[1]), Number(size[2])];
  return width >= WIDE_MIN_UNITS && width / height >= WIDE_ASPECT;
}

function previewTab(look: PreviewLook, elements: Element[]): Tab {
  return { ...look, id: 'diagram-preview', name: '', elements };
}
