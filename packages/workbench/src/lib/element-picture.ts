// The element a Resources dialog is for, as a picture (each product's docs/specs/008-canvas/element-menu-quick-bar.md
// "Resources"): the element drawn by the editor's own headless renderer (its `svgBoxed`, the one its Layers rows,
// minimap and exports use), as this viewer's canvas shows it, then framed for the dialog's preview. The drawing is
// each editor's (every product has its own element model); the framing, the fit and the failure path are this one
// copy's.

/** The box the drawing covers, in canvas units. */
export type PictureBounds = { x: number; y: number; w: number; h: number };

/** What an editor's drawing hands back: the markup, what it covers, and the colour it sits on. */
export type DrawnElement = {
  /** The element's SVG markup: the editor's own renderer's output, every word in it escaped. */
  markup: string;
  bounds: PictureBounds;
  /** The colour behind it on the canvas: the tab's canvas, or the filled page it sits on. */
  paper: string;
};

/** The element as the preview draws it. */
export type ElementPicture = {
  markup: string;
  viewBox: string;
  /** Its size in the preview, in CSS pixels. */
  width: number;
  height: number;
  paper: string;
};

/** The room the picture has in the preview, in CSS pixels: under the stage's top edge (where the badges overhang)
 *  and over its caption. */
export const PICTURE_ROOM = { width: 240, height: 84 } as const;
/** Canvas units around the element, so a border, a shadow or a sketched stroke is never cut off. */
export const PICTURE_PAD = 8;
/** A small element (an icon, a dot) shows at up to twice its canvas size, never so blown up it reads as another. */
export const PICTURE_MAX_SCALE = 2;

const r2 = (n: number) => Math.round(n * 100) / 100;

/** Frames a drawing for the preview: its view box padded, and fitted into the room the preview has. */
export function framePicture({ markup, bounds, paper }: DrawnElement): ElementPicture {
  const w = Math.max(1, bounds.w) + PICTURE_PAD * 2;
  const h = Math.max(1, bounds.h) + PICTURE_PAD * 2;
  const scale = Math.min(PICTURE_ROOM.width / w, PICTURE_ROOM.height / h, PICTURE_MAX_SCALE);
  return {
    markup,
    viewBox: `${r2(bounds.x - PICTURE_PAD)} ${r2(bounds.y - PICTURE_PAD)} ${r2(w)} ${r2(h)}`,
    width: Math.max(1, Math.round(w * scale)),
    height: Math.max(1, Math.round(h * scale)),
    paper,
  };
}

const warned = new Set<string>();

/** Draws and frames the picture. A drawing that throws leaves no picture (the preview's stand-in card shows), logged
 *  once per element kind so a broken face never floods the console. */
export function drawElementPicture(kind: string, draw: () => DrawnElement): ElementPicture | null {
  try {
    return framePicture(draw());
  } catch (error) {
    if (!warned.has(kind)) {
      warned.add(kind);
      console.warn('[resources] element picture failed', {
        kind,
        cause: error instanceof Error ? `${error.name}: ${error.message}` : 'unknown',
      });
    }
    return null;
  }
}
