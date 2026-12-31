// A JPEG's entropy-coded scans (ITU T.81), sequential and progressive, read for a small copy only: of each 8 x 8 block
// the lowest `keep` x `keep` frequencies are kept, which is all a picture drawn at `keep` eighths of its size needs. So
// a 24-megapixel photo costs a few megabytes, where decoding it whole would cost a hundred.

/** Zigzag order: where the k-th coefficient sits in its block. */
// prettier-ignore
const ZIGZAG = [
  0, 1, 8, 16, 9, 2, 3, 10, 17, 24, 32, 25, 18, 11, 4, 5, 12, 19, 26, 33, 40, 48, 41, 34, 27, 20, 13, 6, 7, 14, 21, 28,
  35, 42, 49, 56, 57, 50, 43, 36, 29, 22, 15, 23, 30, 37, 44, 51, 58, 59, 52, 45, 38, 31, 39, 46, 53, 60, 61, 54, 47, 55,
  62, 63,
];

export type Huffman = {
  fast: Int16Array;
  maxCode: Int32Array;
  offset: Int32Array;
  values: Uint8Array;
};
const FAST_BITS = 9;

/** A table from its sixteen counts and its values. */
export function huffman(counts: Uint8Array, values: Uint8Array): Huffman {
  const fast = new Int16Array(1 << FAST_BITS).fill(-1);
  const maxCode = new Int32Array(18).fill(-1);
  const offset = new Int32Array(18);
  let code = 0;
  let k = 0;
  for (let length = 1; length <= 16; length++) {
    offset[length] = k - code;
    for (let i = 0; i < counts[length - 1]!; i++, code++, k++) {
      if (length > FAST_BITS) continue;
      const from = code << (FAST_BITS - length);
      const upTo = Math.min(fast.length, from + (1 << (FAST_BITS - length)));
      for (let f = from; f < upTo; f++) fast[f] = (length << 8) | (values[k] ?? 0);
    }
    maxCode[length] = counts[length - 1]! > 0 ? code - 1 : -1;
    code <<= 1;
  }
  return { fast, maxCode, offset, values };
}

export type Component = {
  id: number;
  h: number;
  v: number;
  table: number;
  // Blocks across and down: those that hold picture, and those stored (whole units).
  columns: number;
  rows: number;
  stride: number;
  lines: number;
  // The kept coefficients of every block, and, in a progressive picture, which of its 64 are not zero yet (two words).
  kept: Int16Array;
  known: Uint32Array | null;
  dc: Huffman | null;
  ac: Huffman | null;
  last: number;
};

export type Scan = {
  components: Component[];
  from: number;
  to: number;
  high: number;
  low: number;
  progressive: boolean;
  restart: number;
  // The frame's units across and down.
  unitsAcross: number;
  unitsDown: number;
};

// The bits of a scan. Past its end (a marker, or the file's), it reads zeros, as every decoder does with a cut file.
class Bits {
  private readonly b: Uint8Array;
  at: number;
  private hold = 0;
  private held = 0;
  // Zero bytes made up past the end: a scan that needs many of them has nothing left to say.
  padded = 0;

  constructor(b: Uint8Array, at: number) {
    this.b = b;
    this.at = at;
  }

  private fill(): void {
    while (this.held <= 16) {
      let byte = 0;
      const next = this.b[this.at];
      if (next === undefined || (next === 0xff && this.b[this.at + 1] !== 0)) this.padded++;
      else {
        byte = next;
        this.at += next === 0xff ? 2 : 1;
      }
      this.hold = (this.hold << 8) | byte;
      this.held += 8;
    }
  }

  bit(): number {
    return this.take(1);
  }

  take(n: number): number {
    if (n === 0) return 0;
    if (this.held < n) this.fill();
    this.held -= n;
    return (this.hold >>> this.held) & ((1 << n) - 1);
  }

  // A signed value of `n` bits (T.81 F.2.2.1 EXTEND).
  signed(n: number): number {
    if (n === 0) return 0;
    const v = this.take(n);
    return v < 1 << (n - 1) ? v - (1 << n) + 1 : v;
  }

  symbol(t: Huffman): number {
    if (this.held < 16) this.fill();
    const found = t.fast[(this.hold >>> (this.held - FAST_BITS)) & ((1 << FAST_BITS) - 1)]!;
    if (found >= 0) {
      this.held -= found >> 8;
      return found & 0xff;
    }
    const peek = (this.hold >>> (this.held - 16)) & 0xffff;
    for (let length = FAST_BITS + 1; length <= 16; length++) {
      const code = peek >>> (16 - length);
      if (t.maxCode[length]! >= 0 && code <= t.maxCode[length]!) {
        this.held -= length;
        return t.values[code + t.offset[length]!] ?? 0;
      }
    }
    // No code: damaged. Its bits are passed so the scan goes on to its end.
    this.held -= 16;
    return 0;
  }

  // On to the next restart: what is left of the byte is dropped, and the marker passed.
  restart(): void {
    this.hold = 0;
    this.held = 0;
    this.padded = 0;
    while (this.at < this.b.length - 1) {
      const marker = this.b[this.at] === 0xff ? this.b[this.at + 1]! : 0;
      if (marker >= 0xd0 && marker <= 0xd7) {
        this.at += 2;
        return;
      }
      if (marker !== 0 && marker !== 0xff) return;
      this.at++;
    }
  }
}

/** One scan read into its components' kept coefficients; where the file goes on after it. */
export function readScan(b: Uint8Array, start: number, scan: Scan, keep: number): number {
  const bits = new Bits(b, start);
  const { from, to, low, progressive } = scan;
  const refine = scan.high > 0;
  // Where a kept coefficient goes in its block's slot; -1 for one the small copy has no use for.
  const slot = ZIGZAG.map((at) =>
    at >> 3 < keep && (at & 7) < keep ? (at >> 3) * keep + (at & 7) : -1,
  );
  let skip = 0;

  const know = (c: Component, block: number, k: number) => {
    const word = block * 2 + (k >> 5);
    c.known![word] = c.known![word]! | (1 << (k & 31));
  };
  const known = (c: Component, block: number, k: number) =>
    (c.known![block * 2 + (k >> 5)]! >>> (k & 31)) & 1;

  const sequential = (c: Component, block: number) => {
    const base = block * keep * keep;
    c.last += bits.signed(bits.symbol(c.dc!) & 15);
    c.kept[base] = c.last;
    for (let k = 1; k < 64; k++) {
      const rs = bits.symbol(c.ac!);
      const size = rs & 15;
      if (size === 0) {
        if (rs < 0xf0) return;
        k += 15;
        continue;
      }
      k += rs >> 4;
      const value = bits.signed(size);
      const at = k < 64 ? slot[k]! : -1;
      if (at >= 0) c.kept[base + at] = value;
    }
  };

  const firstDc = (c: Component, block: number) => {
    c.last += bits.signed(bits.symbol(c.dc!) & 15);
    c.kept[block * keep * keep] = c.last << low;
  };

  const nextDc = (c: Component, block: number) => {
    const at = block * keep * keep;
    if (bits.bit()) c.kept[at] = c.kept[at]! | (1 << low);
  };

  const firstAc = (c: Component, block: number) => {
    if (skip > 0) {
      skip--;
      return;
    }
    const base = block * keep * keep;
    for (let k = from; k <= to; k++) {
      const rs = bits.symbol(c.ac!);
      const run = rs >> 4;
      const size = rs & 15;
      if (size === 0) {
        if (run < 15) {
          skip = (1 << run) - 1 + bits.take(run);
          return;
        }
        k += 15;
        continue;
      }
      k += run;
      const value = bits.signed(size);
      if (k > 63) return;
      know(c, block, k);
      if (slot[k]! >= 0) c.kept[base + slot[k]!] = value * (1 << low);
    }
  };

  // A later pass over the same frequencies: one more bit of each already known, and the new ones between them.
  const nextAc = (c: Component, block: number) => {
    const base = block * keep * keep;
    const better = (k: number) => {
      if (!bits.bit() || slot[k]! < 0) return;
      const at = base + slot[k]!;
      const value = c.kept[at]!;
      c.kept[at] = value + (value < 0 ? -(1 << low) : 1 << low);
    };
    let k = from;
    if (skip === 0) {
      for (; k <= to; k++) {
        const rs = bits.symbol(c.ac!);
        let run = rs >> 4;
        let value = 0;
        if ((rs & 15) === 0) {
          if (run < 15) {
            skip = (1 << run) + bits.take(run);
            break;
          }
        } else value = bits.bit() ? 1 << low : -(1 << low);
        for (; k <= to; k++) {
          if (known(c, block, k)) better(k);
          else if (run-- === 0) break;
        }
        if (value !== 0 && k <= to) {
          know(c, block, k);
          if (slot[k]! >= 0) c.kept[base + slot[k]!] = value;
        }
      }
    }
    if (skip > 0) {
      for (; k <= to; k++) if (known(c, block, k)) better(k);
      skip--;
    }
  };

  const block = !progressive
    ? sequential
    : from === 0
      ? refine
        ? nextDc
        : firstDc
      : refine
        ? nextAc
        : firstAc;

  // One component's scan runs over the blocks that hold picture; several are interleaved, unit by unit.
  const alone = scan.components.length === 1 ? scan.components[0]! : null;
  const across = alone ? alone.columns : scan.unitsAcross;
  const units = across * (alone ? alone.rows : scan.unitsDown);
  for (let unit = 0; unit < units; unit++) {
    if (scan.restart > 0 && unit > 0 && unit % scan.restart === 0) {
      bits.restart();
      skip = 0;
      for (const c of scan.components) c.last = 0;
    }
    // Well past the end of the data, with no restart to find the place again by: the rest was never stored.
    if (bits.padded > 64 && scan.restart === 0) break;
    const [x, y] = [unit % across, Math.floor(unit / across)];
    if (alone) block(alone, y * alone.stride + x);
    else
      for (const c of scan.components)
        for (let v = 0; v < c.v; v++)
          for (let h = 0; h < c.h; h++) block(c, (y * c.v + v) * c.stride + x * c.h + h);
  }
  return bits.at;
}
