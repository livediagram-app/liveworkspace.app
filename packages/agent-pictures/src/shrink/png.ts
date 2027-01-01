// A PNG drawn small without holding it whole: its rows are inflated, unfiltered and added to the small copy one at a
// time, so a picture of any height costs two rows. Every colour type and depth, transparency and Adam7 interlacing.
import { boxShrink, type Rgba, type ShrinkTo } from './box-shrink';

// Channels by colour type: grey, rgb, palette, grey + alpha, rgb + alpha.
const CHANNELS: Readonly<Record<number, number>> = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 };
const DEPTHS: Readonly<Record<number, readonly number[]>> = {
  0: [1, 2, 4, 8, 16],
  2: [8, 16],
  3: [1, 2, 4, 8],
  4: [8, 16],
  6: [8, 16],
};
// Adam7's seven passes: first column, first row, column step, row step.
const ADAM7 = [
  [0, 0, 8, 8],
  [4, 0, 8, 8],
  [0, 4, 4, 8],
  [2, 0, 4, 4],
  [0, 2, 2, 4],
  [1, 0, 2, 2],
  [0, 1, 1, 2],
] as const;

type Header = { width: number; height: number; depth: number; colour: number; interlaced: boolean };
type Parts = {
  header: Header;
  palette: Uint8Array | null;
  clear: Uint8Array | null;
  data: Uint8Array[];
};

function partsOf(bytes: Uint8Array): Parts | null {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let header: Header | null = null;
  let palette: Uint8Array | null = null;
  let clear: Uint8Array | null = null;
  const data: Uint8Array[] = [];
  for (let at = 8; at + 8 <= bytes.length;) {
    const length = view.getUint32(at);
    const type = String.fromCharCode(...bytes.subarray(at + 4, at + 8));
    const body = bytes.subarray(at + 8, at + 8 + length);
    if (type === 'IHDR' && body.length >= 13)
      header = {
        width: view.getUint32(at + 8),
        height: view.getUint32(at + 12),
        depth: body[8]!,
        colour: body[9]!,
        interlaced: body[12] === 1,
      };
    else if (type === 'PLTE') palette = body;
    else if (type === 'tRNS') clear = body;
    else if (type === 'IDAT') data.push(body);
    else if (type === 'IEND') break;
    at += 12 + length;
  }
  if (!header || !DEPTHS[header.colour]?.includes(header.depth)) return null;
  if (header.width === 0 || header.height === 0) return null;
  if (header.colour === 3 && !palette) return null;
  return { header, palette, clear, data };
}

function paeth(a: number, b: number, c: number): number {
  const p = a + b - c;
  const pa = Math.abs(p - a);
  const pb = Math.abs(p - b);
  const pc = Math.abs(p - c);
  if (pa <= pb && pa <= pc) return a;
  return pb <= pc ? b : c;
}

// One row's filter undone in place, from the row above it.
function unfilter(filter: number, row: Uint8Array, above: Uint8Array, bpp: number): void {
  const n = row.length;
  if (filter === 1) for (let i = bpp; i < n; i++) row[i] = row[i]! + row[i - bpp]!;
  else if (filter === 2) for (let i = 0; i < n; i++) row[i] = row[i]! + above[i]!;
  else if (filter === 3)
    for (let i = 0; i < n; i++)
      row[i] = row[i]! + (((i >= bpp ? row[i - bpp]! : 0) + above[i]!) >> 1);
  else if (filter === 4)
    for (let i = 0; i < n; i++)
      row[i] = row[i]! + (i >= bpp ? paeth(row[i - bpp]!, above[i]!, above[i - bpp]!) : above[i]!);
}

// The reader of one unfiltered row into straight RGBA.
function toRgba({ header, palette, clear }: Parts) {
  const { depth, colour } = header;
  const channels = CHANNELS[colour]!;
  const wide = depth === 16;
  const max = (1 << Math.min(depth, 8)) - 1;
  // The one colour a tRNS makes clear in a grey or rgb picture, as its samples are stored.
  const key =
    clear && (colour === 0 || colour === 2) && clear.length >= channels * 2
      ? Array.from({ length: channels }, (_, c) => (clear[c * 2]! << 8) | clear[c * 2 + 1]!)
      : null;
  return (row: Uint8Array, count: number, out: Uint8Array): void => {
    const sample = (i: number): number => {
      if (depth === 8) return row[i]!;
      if (wide) return (row[i * 2]! << 8) | row[i * 2 + 1]!;
      const bit = i * depth;
      return (row[bit >> 3]! >> (8 - depth - (bit & 7))) & max;
    };
    const byte = (v: number) => (wide ? v >> 8 : depth === 8 ? v : (v * 255) / max);
    for (let x = 0; x < count; x++) {
      const at = x * 4;
      const from = x * channels;
      if (colour === 3) {
        const index = sample(from);
        out[at] = palette![index * 3] ?? 0;
        out[at + 1] = palette![index * 3 + 1] ?? 0;
        out[at + 2] = palette![index * 3 + 2] ?? 0;
        out[at + 3] = clear?.[index] ?? 255;
        continue;
      }
      const rgb = colour === 2 || colour === 6;
      const first = sample(from);
      const second = rgb ? sample(from + 1) : first;
      const third = rgb ? sample(from + 2) : first;
      out[at] = byte(first);
      out[at + 1] = byte(second);
      out[at + 2] = byte(third);
      if (colour === 4 || colour === 6) out[at + 3] = byte(sample(from + channels - 1));
      else
        out[at + 3] =
          key && first === key[0] && (!rgb || (second === key[1] && third === key[2])) ? 0 : 255;
    }
  };
}

/** The PNG drawn small, or null when it is damaged past drawing any of it. */
export async function shrinkPng(
  bytes: Uint8Array,
  to: ShrinkTo,
  orientation: number,
): Promise<Rgba | null> {
  const parts = partsOf(bytes);
  if (!parts) return null;
  const { width, height, depth, colour, interlaced } = parts.header;
  const bits = CHANNELS[colour]! * depth;
  const bpp = Math.max(1, bits >> 3);
  const small = boxShrink(width, height, to, orientation);
  const read = toRgba(parts);
  const rgba = new Uint8Array(width * 4);
  const passes = (interlaced ? ADAM7 : [[0, 0, 1, 1] as const])
    .map(([x, y, dx, dy]) => ({
      x,
      y,
      dx,
      dy,
      columns: Math.ceil((width - x) / dx),
      rows: Math.ceil((height - y) / dy),
    }))
    .filter((p) => p.columns > 0 && p.rows > 0);

  let pass = 0;
  let line = 0;
  const rowBytes = () => Math.ceil((passes[pass]!.columns * bits) / 8);
  let row = new Uint8Array(rowBytes());
  let above = new Uint8Array(rowBytes());
  // Where in the current row the next byte goes; -1 is its filter byte.
  let filled = -1;
  let filter = 0;
  let drawn = 0;

  // The rows in one inflated piece; false once the last is drawn.
  const take = (piece: Uint8Array): boolean => {
    for (let at = 0; at < piece.length;) {
      if (filled < 0) {
        filter = piece[at++]!;
        filled = 0;
        continue;
      }
      const n = Math.min(row.length - filled, piece.length - at);
      row.set(piece.subarray(at, at + n), filled);
      filled += n;
      at += n;
      if (filled < row.length) return true;
      unfilter(filter, row, above, bpp);
      const p = passes[pass]!;
      read(row, p.columns, rgba);
      small.row(p.y + line * p.dy, rgba, p.columns, p.x, p.dx);
      drawn++;
      [row, above] = [above, row];
      filled = -1;
      if (++line < p.rows) continue;
      line = 0;
      if (++pass >= passes.length) return false;
      row = new Uint8Array(rowBytes());
      above = new Uint8Array(rowBytes());
    }
    return true;
  };

  const inflate = new DecompressionStream('deflate');
  const writer = inflate.writable.getWriter();
  // Fed as it is read, so only what is waiting is held. A damaged or cut stream errors here and in the read below.
  const feeding = (async () => {
    for (const piece of parts.data) await writer.write(piece as Uint8Array<ArrayBuffer>);
    await writer.close();
  })().catch(() => undefined);
  const reader = inflate.readable.getReader();
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done || !take(value)) break;
    }
  } catch {
    // What was inflated before the damage is drawn, as a browser draws it.
  }
  await reader.cancel().catch(() => undefined);
  await feeding;
  return drawn > 0 ? small.done() : null;
}
