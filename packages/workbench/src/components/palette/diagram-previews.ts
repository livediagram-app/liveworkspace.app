// The pictures of a Diagrams (Concepts) gallery's cards (livediagram's docs/specs/010-palette/
// palette-top-level-categories.md "Diagrams is a gallery of previews", Work Trackers 1922 and 1955): what is the same
// in every editor. Each editor draws its own picture, with the builders that place the element and its export's
// headless renderer (its lib/diagram-previews), so a card cannot drift from what it places; this keeps the drawn
// pictures, says when one is a strip, and names a look.

/** A drawn preview: the picture as an image source, the canvas colour it is drawn on (the card's plate), and whether
 *  it is a strip (its card takes a row). */
export type DiagramPreview = { src: string; paper: string; wide: boolean };

/** What an editor draws for a card: the picture as an SVG document, and the canvas colour under it. */
export type DrawnPreview = { svg: string; paper: string };

// The canvas units around what is drawn: a hairline of canvas, so the diagram fills its card's plate and its labels
// are drawn as big as the plate allows.
export const PREVIEW_PADDING = 6;

// A big picture this much wider than tall (a row of chevrons, a timeline) is a strip: its card takes a row of its own,
// so its labels read at twice the size. A small one (a mind node, a pyramid) reads at half a row already.
const WIDE_ASPECT = 2.5;
const WIDE_MIN_UNITS = 480;

// A preview is a few kilobytes; this many covers every gallery tile in both halves and several looks.
export const PREVIEW_CACHE_LIMIT = 120;

/** Whether a drawn picture is a big strip, from its root's size (no size: not). Read by a left-to-right scan of the
 *  root tag, never a regular expression, so a long or hostile document costs one pass. */
export function isStripSvg(svg: string): boolean {
  if (!svg.startsWith('<svg')) return false;
  const end = svg.indexOf('>');
  const root = end < 0 ? svg : svg.slice(0, end);
  const width = rootSize(root, 'width');
  const height = rootSize(root, 'height');
  if (width === null || height === null || height <= 0) return false;
  return width >= WIDE_MIN_UNITS && width / height >= WIDE_ASPECT;
}

const isSpace = (c: string | undefined) => c === ' ' || c === '\t' || c === '\n' || c === '\r';

// An attribute's number on the root tag (`width="640"`), the attribute named after white space; null when it has
// none or its value is not a number of digits and dots.
function rootSize(root: string, name: string): number | null {
  const opener = `${name}="`;
  for (let at = root.indexOf(opener); at >= 0; at = root.indexOf(opener, at + 1)) {
    if (!isSpace(root[at - 1])) continue;
    const start = at + opener.length;
    const close = root.indexOf('"', start);
    if (close < 0) return null;
    const value = root.slice(start, close);
    for (const c of value) if (c !== '.' && (c < '0' || c > '9')) return null;
    const n = Number(value);
    return value !== '' && Number.isFinite(n) ? n : null;
  }
  return null;
}

/** A look's identity, from the fields it is drawn in: two looks with the same key draw the same previews. */
export function previewLookKey<L extends object>(look: L, fields: readonly (keyof L)[]): string {
  return fields.map((f) => String(look[f] ?? '')).join('|');
}

/** An editor's preview cache: each picture drawn once per tile, look and appearance, then kept (at most `limit`, the
 *  oldest dropped first, so a long session of theme changes never grows it past that). */
export function createDiagramPreviews<A, L, Ap extends string = string>({
  draw,
  lookKey,
  limit = PREVIEW_CACHE_LIMIT,
}: {
  draw: (action: A, look: L, appearance: Ap) => DrawnPreview;
  lookKey: (look: L) => string;
  limit?: number;
}) {
  const cache = new Map<string, DiagramPreview>();
  return {
    preview(tileId: string, action: A, look: L, appearance: Ap): DiagramPreview {
      const key = `${tileId}|${appearance}|${lookKey(look)}`;
      const hit = cache.get(key);
      if (hit) return hit;
      const { svg, paper } = draw(action, look, appearance);
      const drawn = {
        src: `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`,
        paper,
        wide: isStripSvg(svg),
      };
      if (cache.size >= limit) cache.delete(cache.keys().next().value!);
      cache.set(key, drawn);
      return drawn;
    },
    /** How many pictures are kept (tests). */
    size: () => cache.size,
    /** Empties the cache (tests). */
    clear: () => cache.clear(),
  };
}
