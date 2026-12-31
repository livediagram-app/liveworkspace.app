// A WebP drawn small by libwebp (@jsquash/webp's decoder, compiled to WebAssembly), which decodes a picture whole: four
// bytes a pixel in a memory of its own, dropped with the picture. A moving WebP is drawn as its first frame.
//
// Its `decode` ends by building `new Uint8ClampedArray(<view of its memory>)`, a second copy as large as the first. The
// name is looked up as it is called, so for that one synchronous call it answers a reader that shrinks the pixels where
// they lie, and nothing is copied. Should a later version look it up sooner, the copy is made and read instead.
import decoder from '@jsquash/webp/codec/dec/webp_dec.js';
import { boxShrink, type BoxShrink, type Rgba, type ShrinkTo } from './box-shrink';

// The package types it through globals it does not ship with the file.
type Decode = (options: {
  noInitialRun: boolean;
  instantiateWasm: (
    imports: WebAssembly.Imports,
    ready: (instance: WebAssembly.Instance) => void,
  ) => WebAssembly.Exports;
}) => Promise<{ decode: (file: Uint8Array) => { data: unknown } | null }>;
const start = decoder as unknown as Decode;

const tag = (b: Uint8Array, at: number) => String.fromCharCode(...b.subarray(at, at + 4));
const u24 = (b: Uint8Array, at: number) => b[at]! | (b[at + 1]! << 8) | (b[at + 2]! << 16);
const u32 = (b: Uint8Array, at: number) => (u24(b, at) | (b[at + 3]! << 24)) >>> 0;

const HEAD = 12;
const FRAME_HEAD = 16;

type Still = { file: Uint8Array; width: number; height: number; left: number; top: number };

// A frame's chunks (its alpha, its picture) as a WebP file of their own.
function fileOf(chunks: Uint8Array, width: number, height: number): Uint8Array {
  const file = new Uint8Array(HEAD + 18 + chunks.length);
  const view = new DataView(file.buffer);
  const write = (at: number, text: string) => {
    for (let i = 0; i < text.length; i++) file[at + i] = text.charCodeAt(i);
  };
  write(0, 'RIFF');
  view.setUint32(4, file.length - 8, true);
  write(8, 'WEBPVP8X');
  view.setUint32(16, 10, true);
  // The alpha flag, then the size less one, 24 bits each.
  file[20] = tag(chunks, 0) === 'ALPH' ? 0x10 : 0;
  view.setUint32(24, (width - 1) | (((height - 1) & 0xff) << 24), true);
  view.setUint16(28, (height - 1) >> 8, true);
  file.set(chunks, HEAD + 18);
  return file;
}

// The first frame of a moving WebP, or null when the file is a still one.
function firstFrame(b: Uint8Array): Still | null {
  for (let at = HEAD; at + 8 + FRAME_HEAD <= b.length;) {
    const length = u32(b, at + 4);
    if (tag(b, at) === 'ANMF') {
      const head = at + 8;
      const [width, height] = [u24(b, head + 6) + 1, u24(b, head + 9) + 1];
      return {
        file: fileOf(b.subarray(head + FRAME_HEAD, head + length), width, height),
        width,
        height,
        left: u24(b, head) * 2,
        top: u24(b, head + 3) * 2,
      };
    }
    at += 8 + length + (length & 1);
  }
  return null;
}

/** The WebP of `size` drawn small, or null when libwebp cannot read it. `wasm`: the compiled decoder. */
export async function shrinkWebp(
  bytes: Uint8Array,
  size: { width: number; height: number },
  to: ShrinkTo,
  wasm: WebAssembly.Module,
  // Told the decoder's memory, for the test that holds it to a Worker's.
  onMemory?: (memory: WebAssembly.Memory) => void,
): Promise<Rgba | null> {
  const still = firstFrame(bytes) ?? { file: bytes, ...size, left: 0, top: 0 };
  const module = await start({
    noInitialRun: true,
    instantiateWasm: (imports, ready) => {
      const instance = new WebAssembly.Instance(wasm, imports);
      for (const made of Object.values(instance.exports))
        if (made instanceof WebAssembly.Memory) onMemory?.(made);
      ready(instance);
      return instance.exports;
    },
  });
  let small: BoxShrink | null = null;
  const read = (pixels: Uint8Array | Uint8ClampedArray) => {
    if (pixels.length !== still.width * still.height * 4) return;
    small = boxShrink(size.width, size.height, to);
    for (let y = 0; y < still.height; y++)
      small.row(
        still.top + y,
        pixels.subarray(y * still.width * 4, (y + 1) * still.width * 4),
        still.width,
        still.left,
      );
  };
  const real = globalThis.Uint8ClampedArray;
  let copy: { data: unknown } | null = null;
  try {
    globalThis.Uint8ClampedArray = class {
      constructor(pixels: Uint8Array) {
        read(pixels);
      }
    } as unknown as typeof Uint8ClampedArray;
    copy = module.decode(still.file);
  } finally {
    globalThis.Uint8ClampedArray = real;
  }
  if (!small && copy?.data instanceof real) read(copy.data);
  return (small as BoxShrink | null)?.done() ?? null;
}
