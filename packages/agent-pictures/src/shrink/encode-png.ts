// A small copy as a PNG the sheet's renderer reads: RGBA, unfiltered rows, deflated by the platform.
import type { Rgba } from './box-shrink';

function crcTable(): Uint32Array {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
}
let crcs: Uint32Array | null = null;

function crc32(bytes: Uint8Array): number {
  crcs ??= crcTable();
  let c = 0xffffffff;
  for (const byte of bytes) c = crcs[(c ^ byte) & 0xff]! ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type: string, body: Uint8Array): Uint8Array<ArrayBuffer> {
  const out = new Uint8Array(12 + body.length);
  const view = new DataView(out.buffer);
  view.setUint32(0, body.length);
  for (let i = 0; i < 4; i++) out[4 + i] = type.charCodeAt(i);
  out.set(body, 8);
  view.setUint32(8 + body.length, crc32(out.subarray(4, 8 + body.length)));
  return out;
}

const deflated = async (raw: Uint8Array<ArrayBuffer>): Promise<Uint8Array> =>
  new Uint8Array(
    await new Response(
      new Blob([raw]).stream().pipeThrough(new CompressionStream('deflate')),
    ).arrayBuffer(),
  );

export async function encodePng({ width, height, data }: Rgba): Promise<Uint8Array> {
  const header = new Uint8Array(13);
  const view = new DataView(header.buffer);
  view.setUint32(0, width);
  view.setUint32(4, height);
  header[8] = 8;
  header[9] = 6;
  const line = width * 4;
  const raw = new Uint8Array((line + 1) * height);
  for (let y = 0; y < height; y++)
    raw.set(data.subarray(y * line, (y + 1) * line), y * (line + 1) + 1);
  return new Uint8Array(
    await new Blob([
      new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
      chunk('IHDR', header),
      chunk('IDAT', await deflated(raw)),
      chunk('IEND', new Uint8Array(0)),
    ]).arrayBuffer(),
  );
}
