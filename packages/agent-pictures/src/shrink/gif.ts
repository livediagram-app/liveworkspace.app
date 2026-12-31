// A GIF's first frame drawn small, a row at a time: its indexes are unpacked and added to the small copy as they come.
import { boxShrink, type Rgba, type ShrinkTo } from './box-shrink';

const MAX_CODES = 4096;
// An interlaced frame's rows, in the order they are stored: first row and step.
const INTERLACE = [
  [0, 8],
  [4, 8],
  [2, 4],
  [1, 2],
] as const;

// The data after `at` as one run, its sub-blocks joined.
function subBlocks(b: Uint8Array, at: number): Uint8Array {
  let total = 0;
  for (let i = at; i < b.length && b[i]! > 0; i += b[i]! + 1) total += b[i]!;
  const out = new Uint8Array(total);
  let filled = 0;
  for (let i = at; i < b.length && b[i]! > 0; i += b[i]! + 1) {
    out.set(b.subarray(i + 1, i + 1 + b[i]!), filled);
    filled += b[i]!;
  }
  return out;
}

function pastSubBlocks(b: Uint8Array, at: number): number {
  let i = at;
  while (i < b.length && b[i]! > 0) i += b[i]! + 1;
  return i + 1;
}

// Each index of an LZW run, in order, until `each` says stop or the data ends.
function unpack(data: Uint8Array, minBits: number, each: (index: number) => boolean): void {
  const clear = 1 << minBits;
  const end = clear + 1;
  const prefix = new Uint16Array(MAX_CODES);
  const suffix = new Uint8Array(MAX_CODES);
  const stack = new Uint8Array(MAX_CODES + 1);
  for (let i = 0; i < clear; i++) suffix[i] = i;
  let bits = minBits + 1;
  let next = end + 1;
  let last = -1;
  let first = 0;
  let hold = 0;
  let held = 0;
  for (let at = 0; ;) {
    while (held < bits) {
      if (at >= data.length) return;
      hold |= data[at++]! << held;
      held += 8;
    }
    let code = hold & ((1 << bits) - 1);
    hold >>>= bits;
    held -= bits;
    if (code === end) return;
    if (code === clear) {
      bits = minBits + 1;
      next = end + 1;
      last = -1;
      continue;
    }
    // A code no entry has yet: damaged.
    if (code > next || (code === next && last < 0)) return;
    const given = code;
    let depth = 0;
    if (code === next) {
      stack[depth++] = first;
      code = last;
    }
    while (code > end) {
      stack[depth++] = suffix[code]!;
      code = prefix[code]!;
    }
    first = suffix[code]!;
    stack[depth++] = first;
    while (depth > 0) if (!each(stack[--depth]!)) return;
    if (last >= 0 && next < MAX_CODES) {
      prefix[next] = last;
      suffix[next] = first;
      next++;
      if (next === 1 << bits && bits < 12) bits++;
    }
    last = given;
  }
}

/** The GIF's first frame drawn small, or null when it has none to draw. */
export function shrinkGif(b: Uint8Array, to: ShrinkTo): Rgba | null {
  if (b.length < 13) return null;
  const u16 = (at: number) => (b[at] ?? 0) | ((b[at + 1] ?? 0) << 8);
  const [width, height] = [u16(6), u16(8)];
  if (width === 0 || height === 0) return null;
  const tableBytes = (flags: number) => (flags & 0x80 ? 3 << ((flags & 7) + 1) : 0);
  let at = 13 + tableBytes(b[10]!);
  let colours = b.subarray(13, at);
  let clear = -1;
  while (at < b.length && b[at] !== 0x2c) {
    // Only an extension may come before the frame: a graphic control names the clear colour, the rest are passed.
    if (b[at] !== 0x21) return null;
    if (b[at + 1] === 0xf9 && (b[at + 3] ?? 0) & 1) clear = b[at + 6] ?? -1;
    at = pastSubBlocks(b, at + 2);
  }
  if (at + 11 > b.length) return null;
  const [left, top, columns, rows] = [u16(at + 1), u16(at + 3), u16(at + 5), u16(at + 7)];
  const flags = b[at + 9]!;
  at += 10;
  if (flags & 0x80) {
    colours = b.subarray(at, at + tableBytes(flags));
    at += tableBytes(flags);
  }
  const minBits = b[at]!;
  if (columns === 0 || rows === 0 || minBits < 1 || minBits > 8) return null;

  const small = boxShrink(width, height, to);
  const rgba = new Uint8Array(columns * 4);
  const passes = flags & 0x40 ? INTERLACE : [[0, 1] as const];
  let pass = 0;
  let y: number = 0;
  let x = 0;
  let drawn = 0;
  unpack(subBlocks(b, at + 1), minBits, (index) => {
    const to4 = x * 4;
    rgba[to4] = colours[index * 3] ?? 0;
    rgba[to4 + 1] = colours[index * 3 + 1] ?? 0;
    rgba[to4 + 2] = colours[index * 3 + 2] ?? 0;
    rgba[to4 + 3] = index === clear ? 0 : 255;
    if (++x < columns) return true;
    x = 0;
    small.row(top + y, rgba, columns, left);
    drawn++;
    y += passes[pass]![1];
    while (y >= rows) {
      if (++pass >= passes.length) return false;
      y = passes[pass]![0];
    }
    return true;
  });
  return drawn > 0 ? small.done() : null;
}
