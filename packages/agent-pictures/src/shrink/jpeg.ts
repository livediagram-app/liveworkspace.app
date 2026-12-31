// A JPEG drawn small from its lowest frequencies (./jpeg-scan.ts): at one, two, four or eight eighths of its size,
// whichever is the least that still fills the small copy. Sequential and progressive, grey, colour and CMYK, any
// subsampling, turned by its Exif orientation.
import { boxShrink, fitScale, type Rgba, type ShrinkTo } from './box-shrink';
import { huffman, readScan, type Component, type Huffman } from './jpeg-scan';

// A real progressive file has about ten scans; each one walks every block.
const SCANS_MAX = 64;
// Where the k-th value of a quantisation table sits is the scan's zigzag too: worked out once, from the diagonals.
function zigzag(): number[] {
  const order: number[] = [];
  for (let d = 0; d < 15; d++) {
    const cells: number[] = [];
    for (let y = Math.max(0, d - 7); y <= Math.min(7, d); y++) cells.push(y * 8 + (d - y));
    order.push(...(d % 2 === 0 ? cells.reverse() : cells));
  }
  return order;
}

type Frame = {
  width: number;
  height: number;
  progressive: boolean;
  components: Component[];
  unitsAcross: number;
  unitsDown: number;
};

// The inverse transform of a block's lowest `keep` frequencies to `keep` pixels a side.
function inverse(keep: number): Float32Array {
  const m = new Float32Array(keep * keep);
  for (let x = 0; x < keep; x++)
    for (let u = 0; u < keep; u++)
      m[x * keep + u] =
        Math.sqrt(keep / 8) *
        Math.sqrt((u === 0 ? 1 : 2) / keep) *
        Math.cos(((2 * x + 1) * u * Math.PI) / (2 * keep));
  return m;
}

// A component's pixels at `keep` eighths of its size, its blocks side by side.
function plane(c: Component, table: Uint16Array, keep: number): Uint8ClampedArray {
  const m = inverse(keep);
  const n = keep * keep;
  const width = c.stride * keep;
  const out = new Uint8ClampedArray(width * c.lines * keep);
  const half = new Float32Array(n);
  for (let block = 0; block < c.stride * c.lines; block++) {
    const base = block * n;
    for (let v = 0; v < keep; v++)
      for (let x = 0; x < keep; x++) {
        let sum = 0;
        for (let u = 0; u < keep; u++)
          sum += m[x * keep + u]! * c.kept[base + v * keep + u]! * table[v * 8 + u]!;
        half[v * keep + x] = sum;
      }
    const at = Math.floor(block / c.stride) * keep * width + (block % c.stride) * keep;
    for (let y = 0; y < keep; y++)
      for (let x = 0; x < keep; x++) {
        let sum = 128;
        for (let v = 0; v < keep; v++) sum += m[y * keep + v]! * half[v * keep + x]!;
        out[at + y * width + x] = sum;
      }
  }
  return out;
}

const clamp = (v: number) => (v < 0 ? 0 : v > 255 ? 255 : v);

/** The JPEG drawn small, or null when it is damaged or in a form no browser draws either. */
export function shrinkJpeg(b: Uint8Array, to: ShrinkTo, orientation: number): Rgba | null {
  const order = zigzag();
  const quant: Uint16Array[] = [];
  const dc: Huffman[] = [];
  const ac: Huffman[] = [];
  let frame: Frame | null = null;
  let keep = 8;
  let restart = 0;
  let adobe = -1;
  let scans = 0;
  const u16 = (at: number) => ((b[at] ?? 0) << 8) | (b[at + 1] ?? 0);

  for (let at = 2; at + 4 <= b.length;) {
    if (b[at] !== 0xff || b[at + 1] === 0xff || b[at + 1] === 0) {
      at++;
      continue;
    }
    const marker = b[at + 1]!;
    if (marker === 0xd9) break;
    if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd8)) {
      at += 2;
      continue;
    }
    const length = u16(at + 2);
    const end = Math.min(b.length, at + 2 + length);
    let p = at + 4;
    at = Math.max(at + 4, end);
    if (marker === 0xdb) {
      while (p < end) {
        const info = b[p++]!;
        const wide = info >> 4 > 0;
        const table = new Uint16Array(64);
        for (let k = 0; k < 64; k++, p += wide ? 2 : 1)
          table[order[k]!] = wide ? u16(p) : (b[p] ?? 0);
        quant[info & 3] = table;
      }
    } else if (marker === 0xc4) {
      while (p + 17 <= end) {
        const info = b[p]!;
        const counts = b.subarray(p + 1, p + 17);
        const total = counts.reduce((sum, n) => sum + n, 0);
        (info >> 4 ? ac : dc)[info & 3] = huffman(counts, b.subarray(p + 17, p + 17 + total));
        p += 17 + total;
      }
    } else if (marker === 0xdd) restart = u16(p);
    else if (marker === 0xee) {
      if (String.fromCharCode(...b.subarray(p, p + 5)) === 'Adobe') adobe = b[p + 11] ?? -1;
    } else if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc8 && marker !== 0xcc) {
      // Baseline, extended and progressive, Huffman coded, 8 bits a sample: what browsers draw. One frame a file.
      if (frame || marker > 0xc2 || b[p] !== 8) return null;
      const [height, width, count] = [u16(p + 1), u16(p + 3), b[p + 5] ?? 0];
      if (width === 0 || height === 0 || ![1, 3, 4].includes(count)) return null;
      const turned = orientation >= 5;
      const scale = fitScale(turned ? height : width, turned ? width : height, to);
      keep = [1, 2, 4].find((n) => n / 8 >= scale) ?? 8;
      const sampling = Array.from({ length: count }, (_, i) => {
        const hv = b[p + 7 + i * 3] ?? 0;
        return { h: hv >> 4, v: hv & 15 };
      });
      if (sampling.some(({ h, v }) => h < 1 || h > 4 || v < 1 || v > 4)) return null;
      const maxH = Math.max(...sampling.map((s) => s.h));
      const maxV = Math.max(...sampling.map((s) => s.v));
      const unitsAcross = Math.ceil(width / (8 * maxH));
      const unitsDown = Math.ceil(height / (8 * maxV));
      const progressive = marker === 0xc2;
      frame = {
        width,
        height,
        progressive,
        unitsAcross,
        unitsDown,
        components: sampling.map(({ h, v }, i) => {
          const [stride, lines] = [unitsAcross * h, unitsDown * v];
          return {
            id: b[p + 6 + i * 3] ?? 0,
            h,
            v,
            table: (b[p + 8 + i * 3] ?? 0) & 3,
            columns: Math.ceil((width * h) / maxH / 8),
            rows: Math.ceil((height * v) / maxV / 8),
            stride,
            lines,
            kept: new Int16Array(stride * lines * keep * keep),
            known: progressive ? new Uint32Array(stride * lines * 2) : null,
            dc: null,
            ac: null,
            last: 0,
          };
        }),
      };
    } else if (marker === 0xda) {
      if (!frame || ++scans > SCANS_MAX) break;
      const count = b[p++] ?? 0;
      const components: Component[] = [];
      for (let i = 0; i < count; i++, p += 2) {
        const c = frame.components.find((one) => one.id === b[p]);
        const tables = b[p + 1] ?? 0;
        if (!c || components.includes(c)) return null;
        c.dc = dc[(tables >> 4) & 3] ?? null;
        c.ac = ac[tables & 3] ?? null;
        c.last = 0;
        components.push(c);
      }
      const [from, upTo, approx] = [b[p] ?? 0, b[p + 1] ?? 0, b[p + 2] ?? 0];
      const { progressive } = frame;
      const high = approx >> 4;
      const needsDc = !progressive || (from === 0 && high === 0);
      const needsAc = !progressive || from > 0;
      if (
        components.length === 0 ||
        (progressive && (upTo > 63 || from > upTo || (from > 0 && components.length > 1))) ||
        components.some((c) => (needsDc && !c.dc) || (needsAc && !c.ac))
      )
        break;
      at = readScan(
        b,
        end,
        {
          components,
          from,
          to: upTo,
          high,
          low: approx & 15,
          progressive,
          restart,
          unitsAcross: frame.unitsAcross,
          unitsDown: frame.unitsDown,
        },
        keep,
      );
    }
  }
  if (!frame || scans === 0) return null;
  if (frame.components.some((c) => !quant[c.table])) return null;
  return paint(frame, quant, keep, adobe, to, orientation);
}

// The planes put together in RGB, a row at a time, into the small copy.
function paint(
  frame: Frame,
  quant: readonly Uint16Array[],
  keep: number,
  adobe: number,
  to: ShrinkTo,
  orientation: number,
): Rgba {
  const { components } = frame;
  const width = Math.ceil((frame.width * keep) / 8);
  const height = Math.ceil((frame.height * keep) / 8);
  const maxH = Math.max(...components.map((c) => c.h));
  const maxV = Math.max(...components.map((c) => c.v));
  const planes = components.map((c) => ({
    pixels: plane(c, quant[c.table]!, keep),
    line: c.stride * keep,
    // Which of the plane's pixels each of the picture's columns shows.
    column: Uint32Array.from({ length: width }, (_, x) => Math.floor((x * c.h) / maxH)),
    v: c.v,
  }));
  const small = boxShrink(width, height, to, orientation);
  const rgba = new Uint8Array(width * 4).fill(255);
  // Adobe's marker says how the colours are kept; without it, three named R, G and B are just that.
  const named = components.map((c) => String.fromCharCode(c.id)).join('') === 'RGB';
  const ycc = components.length === 3 ? (adobe >= 0 ? adobe !== 0 : !named) : adobe === 2;
  for (let y = 0; y < height; y++) {
    const from = planes.map((p) => Math.floor((y * p.v) / maxV) * p.line);
    for (let x = 0; x < width; x++) {
      const at = x * 4;
      const read = (i: number) => planes[i]!.pixels[from[i]! + planes[i]!.column[x]!]!;
      const first = read(0);
      if (planes.length === 1) {
        rgba[at] = first;
        rgba[at + 1] = first;
        rgba[at + 2] = first;
        continue;
      }
      let [r, g, blue] = [first, read(1), read(2)];
      if (ycc) {
        const [cb, cr] = [g - 128, blue - 128];
        r = clamp(first + 1.402 * cr);
        g = clamp(first - 0.344136 * cb - 0.714136 * cr);
        blue = clamp(first + 1.772 * cb);
      }
      if (planes.length === 4) {
        // Kept as how much light is left, as Adobe writes CMYK and every browser reads it.
        const k = read(3) / 255;
        r *= k;
        g *= k;
        blue *= k;
      }
      rgba[at] = r;
      rgba[at + 1] = g;
      rgba[at + 2] = blue;
    }
    small.row(y, rgba, width);
  }
  return small.done();
}
