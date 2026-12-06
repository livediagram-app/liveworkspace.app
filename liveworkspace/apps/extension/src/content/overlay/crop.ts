// Capture's geometry (extension.md "Capture"): the dragged area in CSS px, the same area in the screenshot's own
// pixels (devicePixelRatio and page zoom both show up as the shot being wider than the viewport), and fitting the
// crop on screen beside the tray.

export type Point = { x: number; y: number };
export type Rect = { x: number; y: number; w: number; h: number };
export type Size = { w: number; h: number };

/** Smaller than this, a drag was a click: Capture takes the whole visible page instead. */
export const MIN_DRAG = 8;

/** The longest edge sent with a capture: a 5K screen's full shot would be a 20 MB PNG on the wire. */
export const MAX_EDGE = 2560;

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

/** The rectangle between two points of a drag, either direction, kept inside `bounds`. */
export function rectBetween(a: Point, b: Point, bounds: Size): Rect {
  const x1 = clamp(Math.min(a.x, b.x), 0, bounds.w);
  const y1 = clamp(Math.min(a.y, b.y), 0, bounds.h);
  const x2 = clamp(Math.max(a.x, b.x), 0, bounds.w);
  const y2 = clamp(Math.max(a.y, b.y), 0, bounds.h);
  return { x: x1, y: y1, w: x2 - x1, h: y2 - y1 };
}

export const isDrag = (r: Rect) => r.w >= MIN_DRAG && r.h >= MIN_DRAG;

/** "576 × 332", rounded as the person sees it. */
export const sizeLabel = (r: Rect) => `${Math.round(r.w)} × ${Math.round(r.h)}`;

/** The shot's pixels per CSS px: devicePixelRatio and zoom, read from the shot itself so the two never disagree. */
export function shotScale(shot: Size, viewport: Size): number {
  return viewport.w > 0 ? shot.w / viewport.w : 1;
}

/** `area` (CSS px) in the shot's whole pixels, inside the shot. */
export function sourceRect(area: Rect, scale: number, shot: Size): Rect {
  const x = clamp(Math.round(area.x * scale), 0, shot.w);
  const y = clamp(Math.round(area.y * scale), 0, shot.h);
  const w = clamp(Math.round(area.w * scale), 0, shot.w - x);
  const h = clamp(Math.round(area.h * scale), 0, shot.h - y);
  return { x, y, w, h };
}

/** The size to send: the crop as is, or scaled down so its longest edge is `max`. */
export function capSize(size: Size, max = MAX_EDGE): Size {
  const long = Math.max(size.w, size.h);
  if (long <= max) return size;
  const k = max / long;
  return { w: Math.max(1, Math.round(size.w * k)), h: Math.max(1, Math.round(size.h * k)) };
}

/** Where the crop shows while it is marked up: where it was taken when it fits `room`, else scaled down and centred
 *  in it. Never scaled up. */
export function placeCrop(area: Rect, room: Rect): Rect {
  const inside =
    area.x >= room.x &&
    area.y >= room.y &&
    area.x + area.w <= room.x + room.w &&
    area.y + area.h <= room.y + room.h;
  if (inside) return area;
  const k = Math.min(1, room.w / area.w, room.h / area.h);
  const w = area.w * k;
  const h = area.h * k;
  return { x: room.x + (room.w - w) / 2, y: room.y + (room.h - h) / 2, w, h };
}

/** Loads the shot and cuts `area` out of it, at the shot's full resolution. */
export async function cropShot(
  dataUrl: string,
  area: Rect,
  viewport: Size,
): Promise<HTMLCanvasElement> {
  const img = new Image();
  img.src = dataUrl;
  await img.decode();
  const shot = { w: img.naturalWidth, h: img.naturalHeight };
  const src = sourceRect(area, shotScale(shot, viewport), shot);
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, src.w);
  canvas.height = Math.max(1, src.h);
  canvas.getContext('2d')?.drawImage(img, src.x, src.y, src.w, src.h, 0, 0, src.w, src.h);
  return canvas;
}
