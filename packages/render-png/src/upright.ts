// The pictures in a drawing stood up before resvg draws it (liveworkspace/docs/specs/013-export/vector-pdf.md
// "Pictures stay pictures"). A phone's portrait photo is stored on its side with an Orientation saying so; a browser
// turns it, the vector PDF turns it, and resvg draws the pixels as they are stored. So an `<image>` whose data URL
// carries an Orientation is laid out here in the box as the stored picture sees it, and turned by a matrix.

import { pictureOrientation } from '@liveworkspace/media/orientation';

const IMAGE_TAG = /<image\b([^>]*)>/g;
const ATTRIBUTE = /([\w:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g;
const PICTURE_DATA = /^data:image\/(?:jpeg|jpg|png);base64,/;
// The base64 read for an Orientation: 96 KB of the file, past a whole Exif segment (64 KB at most) and what comes
// before it. A multiple of four, so it decodes on its own.
const HEAD_CHARS = 128 * 1024;
// What places the picture; every other attribute (a filter, a clip) stays around it, in the drawing's own axes.
const PLACING = new Set(['x', 'y', 'width', 'height', 'preserveAspectRatio', 'href', 'xlink:href']);

function orientationOf(href: string): number {
  const head = PICTURE_DATA.exec(href)?.[0];
  if (!head) return 1;
  try {
    const text = atob(href.slice(head.length, head.length + HEAD_CHARS));
    return pictureOrientation(Uint8Array.from(text, (c) => c.charCodeAt(0)));
  } catch {
    // Not base64: resvg draws nothing for it either.
    return 1;
  }
}

// The orientations whose stored picture runs across the box's height, and those whose stored left edge, or top edge,
// shows at the far end.
const SIDEWAYS = new Set([5, 6, 7, 8]);
const LEFT_IS_FAR = new Set([2, 3, 7, 8]);
const TOP_IS_FAR = new Set([3, 4, 6, 7]);

const opposite = { Min: 'Max', Mid: 'Mid', Max: 'Min' } as const;
type Align = keyof typeof opposite;

// `xMaxYMin slice` as the stored picture's axes have it.
function turnedAspect(value: string, orientation: number): string {
  const found = /^\s*x(Min|Mid|Max)Y(Min|Mid|Max)(.*)$/.exec(value);
  if (!found) return value;
  const [x, y] = [found[1] as Align, found[2] as Align];
  const across = SIDEWAYS.has(orientation) ? y : x;
  const down = SIDEWAYS.has(orientation) ? x : y;
  return (
    `x${LEFT_IS_FAR.has(orientation) ? opposite[across] : across}` +
    `Y${TOP_IS_FAR.has(orientation) ? opposite[down] : down}${found[3]}`
  );
}

/** `svg` with every oriented picture turned; the same string when it holds none. */
export function uprightPictures(svg: string): string {
  return svg.includes('data:image/')
    ? svg.replace(IMAGE_TAG, (tag: string, attributes: string) => uprightTag(tag, attributes))
    : svg;
}

function uprightTag(tag: string, attributes: string): string {
  const all = [...attributes.matchAll(ATTRIBUTE)].map((m) => [m[1]!, m[2] ?? m[3]!] as const);
  const given = new Map(all);
  const href = given.get('href') ?? given.get('xlink:href') ?? '';
  const orientation = orientationOf(href);
  if (orientation === 1) return tag;
  const [x, y] = [Number(given.get('x') ?? 0), Number(given.get('y') ?? 0)];
  const [width, height] = [Number(given.get('width')), Number(given.get('height'))];
  // A size not in plain numbers can't be turned here: it is drawn as stored.
  if (![x, y].every(Number.isFinite) || !(width > 0) || !(height > 0)) return tag;
  const sideways = SIDEWAYS.has(orientation);
  const [leftFar, topFar] = [LEFT_IS_FAR.has(orientation), TOP_IS_FAR.has(orientation)];
  // The stored picture's own axes in the box: where its left to right and its top to bottom run, and where it starts.
  const matrix = sideways
    ? [0, leftFar ? -1 : 1, topFar ? -1 : 1, 0, topFar ? x + width : x, leftFar ? y + height : y]
    : [leftFar ? -1 : 1, 0, 0, topFar ? -1 : 1, leftFar ? x + width : x, topFar ? y + height : y];
  const [w, h] = sideways ? [height, width] : [width, height];
  const aspect = given.get('preserveAspectRatio');
  const around = all.filter(([name]) => !PLACING.has(name)).map(([n, v]) => ` ${n}="${v}"`);
  const closed = attributes.trimEnd().endsWith('/');
  const image =
    `<image width="${w}" height="${h}" transform="matrix(${matrix.join(' ')})"` +
    `${aspect ? ` preserveAspectRatio="${turnedAspect(aspect, orientation)}"` : ''} href="${href}"/>`;
  // An open tag (a picture with its title) stays open, as an empty picture that carries the title.
  return `<g${around.join('')}>${image}</g>${closed ? '' : '<image>'}`;
}
