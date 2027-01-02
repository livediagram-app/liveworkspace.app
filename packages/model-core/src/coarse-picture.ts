// What a file keeps of another file's picture (liveworkspace/docs/specs/004-index/live-embeds.md "The snapshot
// picture"): a coarse picture, at most COARSE_PICTURE_MAX_EDGE pixels on its longer side, for the colours and the place
// of things. An embedded file's picture itself comes from the file, asked as the reader each time it is drawn.
//
// `withCoarsePictures` keeps stored and sent JSON to that rule: any other picture held in one of the fields below goes,
// the element staying as it is. It works on the JSON text, so a large document is never parsed for it, and text with
// none of the fields (nearly all of it) is handed back as it came. Pure and dependency-free, for the browser and the
// Worker alike.

/** The longer side of a coarse picture, in pixels. Safe range 8 to 24. */
export const COARSE_PICTURE_MAX_EDGE = 16;
/** A 16 x 16 PNG of any colours fits, with room for the chunks a browser adds. */
export const COARSE_PICTURE_MAX_CHARS = 2_000;

const PNG_PREFIX = 'data:image/png;base64,';
// The PNG signature, then the header chunk: its length, its name, the width and the height.
const PNG_START = '\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR';
// 32 base64 characters are the first 24 bytes: everything up to the end of the height.
const HEADER_CHARS = 32;
const BASE64 = /^[A-Za-z0-9+/]+={0,2}$/;

/** Whether `v` is a picture a file may keep of another: a PNG data URL of at most 16 pixels a side. */
export function isCoarsePicture(v: unknown): v is string {
  if (typeof v !== 'string' || v.length > COARSE_PICTURE_MAX_CHARS || !v.startsWith(PNG_PREFIX))
    return false;
  const body = v.slice(PNG_PREFIX.length);
  if (body.length < HEADER_CHARS || !BASE64.test(body)) return false;
  const head = atob(body.slice(0, HEADER_CHARS));
  if (!head.startsWith(PNG_START)) return false;
  const side = (at: number) => [0, 1, 2, 3].reduce((n, i) => n * 256 + head.charCodeAt(at + i), 0);
  return [side(16), side(20)].every((n) => n >= 1 && n <= COARSE_PICTURE_MAX_EDGE);
}

// The fields that hold another file's picture: an Embed element's and a Dashboard slot's, and a site's file embed's.
const FIELDS = ['livePoster', 'poster'] as const;
const QUOTE = 0x22;
const BACKSLASH = 0x5c;
const COMMA = 0x2c;
const COLON = 0x3a;
const isSpace = (c: number) => c === 0x20 || c === 0x0a || c === 0x0d || c === 0x09;

type Cut = [from: number, to: number];

// The member whose name starts at `at`, when it holds a picture that is not coarse: where to cut, or null to leave it.
// JSON held inside a JSON string has its quotes escaped, each by the same run of backslashes.
function cutAt(text: string, at: number, field: string): Cut | null {
  if (text.charCodeAt(at - 1) !== QUOTE) return null;
  let open = at - 1;
  while (text.charCodeAt(open - 1) === BACKSLASH) open--;
  const quote = text.slice(open, at);
  let i = at + field.length;
  if (!text.startsWith(quote, i)) return null;
  i += quote.length;
  while (isSpace(text.charCodeAt(i))) i++;
  if (text.charCodeAt(i) !== COLON) return null;
  i++;
  while (isSpace(text.charCodeAt(i))) i++;
  if (!text.startsWith(quote, i)) return null;
  const from = i + quote.length;
  if (!text.startsWith('data:image', from)) return null;
  const close = text.indexOf(quote, from);
  // A piece of a longer text, cut inside the picture: the whole text is where it is read.
  if (close < 0) return null;
  if (isCoarsePicture(text.slice(from, close).replaceAll('\\', ''))) return null;
  // The member goes with the comma after it, else the one before it.
  const end = close + quote.length;
  let next = end;
  while (isSpace(text.charCodeAt(next))) next++;
  if (text.charCodeAt(next) === COMMA) return [open, next + 1];
  let before = open - 1;
  while (isSpace(text.charCodeAt(before))) before--;
  if (text.charCodeAt(before) === COMMA) open = before;
  return [open, end];
}

/** JSON text with every embedded file's picture coarse or gone; the same string when there is nothing to change. */
export function withCoarsePictures(text: string): string {
  const cuts: Cut[] = [];
  for (const field of FIELDS)
    for (let at = text.indexOf(field); at >= 0; at = text.indexOf(field, at + field.length)) {
      const cut = cutAt(text, at, field);
      if (!cut) continue;
      cuts.push(cut);
      at = cut[1] - field.length;
    }
  if (cuts.length === 0) return text;
  cuts.sort((a, b) => a[0] - b[0]);
  let out = '';
  let from = 0;
  for (const [start, end] of cuts) {
    out += text.slice(from, Math.max(from, start));
    from = Math.max(from, end);
  }
  return out + text.slice(from);
}

/** A JSON value by the same rule; the very same value when there is nothing to change. */
export function withCoarsePicturesIn<T>(value: T): T {
  const text = JSON.stringify(value) as string | undefined;
  if (text === undefined) return value;
  const kept = withCoarsePictures(text);
  return kept === text ? value : (JSON.parse(kept) as T);
}
