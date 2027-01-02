// Text as the rows its view draws (liveworkspace/docs/specs/006-media/blueprints/file-viewer.md "Text"). A row is a line, or
// a piece of one too long to draw whole; rows are drawn in blocks, and only the blocks near the screen are in the page.

/** A longer line goes on in the next row. */
export const ROW_CHARS = 2_000;
export const BLOCK_ROWS = 50;

/** The rows of a text: each one's start, end and line number (0 for a line going on). */
export type Rows = {
  start: Uint32Array;
  end: Uint32Array;
  line: Uint32Array;
  lines: number;
  longest: number;
};

export function rowsOf(text: string): Rows {
  const start: number[] = [];
  const end: number[] = [];
  const line: number[] = [];
  let lines = 0;
  let longest = 0;
  const n = text.length;
  let from = 0;
  while (from <= n) {
    const at = text.indexOf('\n', from);
    const to = at < 0 ? n : at;
    // A file that ends its last line ends there: no empty line follows it.
    if (from === n && lines > 0) break;
    lines += 1;
    let piece = from;
    do {
      let cut = Math.min(to, piece + ROW_CHARS);
      // Never between the halves of one character.
      if (cut < to && text.charCodeAt(cut) >= 0xdc00 && text.charCodeAt(cut) <= 0xdfff) cut -= 1;
      start.push(piece);
      end.push(cut);
      line.push(piece === from ? lines : 0);
      longest = Math.max(longest, cut - piece);
      piece = cut;
    } while (piece < to);
    from = to + 1;
  }
  return {
    start: Uint32Array.from(start),
    end: Uint32Array.from(end),
    line: Uint32Array.from(line),
    lines,
    longest,
  };
}

/** The row holding the character at `at`. */
export function rowOf({ start }: Rows, at: number): number {
  let low = 0;
  let high = start.length - 1;
  while (low < high) {
    const mid = (low + high + 1) >> 1;
    if (start[mid]! <= at) low = mid;
    else high = mid - 1;
  }
  return low;
}

export const blocksIn = (rows: Rows): number => Math.ceil(rows.start.length / BLOCK_ROWS);

/** A block's height before it is drawn: its rows, each as many lines tall as its characters need at `cols` a line
 *  (Infinity: lines don't wrap). */
export function guessBlock(rows: Rows, block: number, cols: number, lineHeight: number): number {
  const to = Math.min(rows.start.length, (block + 1) * BLOCK_ROWS);
  let tall = 0;
  for (let r = block * BLOCK_ROWS; r < to; r++)
    tall += Math.max(1, Math.ceil((rows.end[r]! - rows.start[r]!) / cols));
  return tall * lineHeight;
}

/** Each block's top, and the whole height after the last. */
export function blockTops(count: number, heightOf: (block: number) => number): Float64Array {
  const tops = new Float64Array(count + 1);
  for (let b = 0; b < count; b++) tops[b + 1] = tops[b]! + heightOf(b);
  return tops;
}

/** The last block that starts at or above `y`. */
export function blockAt(tops: Float64Array, y: number): number {
  let low = 0;
  let high = Math.max(0, tops.length - 2);
  while (low < high) {
    const mid = (low + high + 1) >> 1;
    if (tops[mid]! <= y) low = mid;
    else high = mid - 1;
  }
  return low;
}

export type Piece = { text: string; colour: number; match: number };
export type Stretch = { from: number; to: number; match: number };

// The first of `count` ordered things whose end is past `at`.
function firstPast(count: number, endOf: (i: number) => number, at: number): number {
  let low = 0;
  let high = count;
  while (low < high) {
    const mid = (low + high) >> 1;
    if (endOf(mid) <= at) low = mid + 1;
    else high = mid;
  }
  return low;
}

/** A row's text cut where its colour changes or a match starts and ends. `match` is -1 outside one. */
export function piecesOf(
  text: string,
  start: number,
  end: number,
  colours: Uint32Array,
  marks: readonly Stretch[],
): Piece[] {
  const pieces: Piece[] = [];
  let c = firstPast(colours.length / 3, (i) => colours[i * 3 + 1]!, start);
  let m = firstPast(marks.length, (i) => marks[i]!.to, start);
  let at = start;
  while (at < end) {
    while (c * 3 < colours.length && colours[c * 3 + 1]! <= at) c += 1;
    while (m < marks.length && marks[m]!.to <= at) m += 1;
    let to = end;
    let colour = 0;
    let match = -1;
    if (c * 3 < colours.length) {
      const from = colours[c * 3]!;
      if (from <= at) {
        colour = colours[c * 3 + 2]!;
        to = Math.min(to, colours[c * 3 + 1]!);
      } else to = Math.min(to, from);
    }
    const mark = marks[m];
    if (mark) {
      if (mark.from <= at) {
        match = mark.match;
        to = Math.min(to, mark.to);
      } else to = Math.min(to, mark.from);
    }
    pieces.push({ text: text.slice(at, to), colour, match });
    at = to;
  }
  return pieces;
}
