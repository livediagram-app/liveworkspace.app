// The part of the canvas's visible band a panel leaves free (docs/specs/008-canvas/diagram-check.md "What it shows":
// a row's elements are centred where they can be seen, not under the open Tools panel). Screen pixels.

export type ScreenBand = { left: number; top: number; right: number; bottom: number };

const area = (b: ScreenBand) => Math.max(0, b.right - b.left) * Math.max(0, b.bottom - b.top);

/** The largest of the four strips of `band` beside `avoid` (left, right, above, below), or `band` itself when
 *  `avoid` does not cover any of it. */
export function bandBeside(band: ScreenBand, avoid: ScreenBand): ScreenBand {
  const overlaps =
    avoid.left < band.right &&
    avoid.right > band.left &&
    avoid.top < band.bottom &&
    avoid.bottom > band.top;
  if (!overlaps) return band;
  const strips: ScreenBand[] = [
    { ...band, right: Math.min(band.right, avoid.left) },
    { ...band, left: Math.max(band.left, avoid.right) },
    { ...band, bottom: Math.min(band.bottom, avoid.top) },
    { ...band, top: Math.max(band.top, avoid.bottom) },
  ];
  let best = strips[0]!;
  for (const strip of strips) if (area(strip) > area(best)) best = strip;
  // A panel covering the whole band leaves nowhere better: centre in the band as before.
  return area(best) > 0 ? best : band;
}
