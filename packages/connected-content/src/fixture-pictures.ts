// The fixed sources' pictures (fixtures.ts): small painted scenes in the studio's colours, drawn on request as PNGs so
// a local run and the tests serve real pictures at real sizes with no file kept in the repository. Tests and local
// runs only: a deployed Worker never answers them.

type Rgb = readonly [number, number, number];
type Shape = { cx: number; cy: number; rx: number; ry: number; colour: Rgb; score?: boolean };
type Scene = { width: number; height: number; top: Rgb; bottom: Rgb; bench: Rgb; blobs: Shape[] };

const CRUST: Rgb = [154, 82, 38];
const DARK: Rgb = [92, 52, 30];
const PALE: Rgb = [214, 160, 98];
const BUN: Rgb = [196, 120, 58];

/** The scenes by gallery id, each with the size the fixtures place it at (twice that, for a sharp screen). */
const SCENES: Readonly<Record<string, Scene>> = {
  fx_rye: {
    width: 1600,
    height: 1068,
    top: [246, 238, 226],
    bottom: [226, 211, 190],
    bench: [120, 86, 60],
    blobs: [
      { cx: 0.24, cy: 0.62, rx: 0.17, ry: 0.13, colour: DARK, score: true },
      { cx: 0.5, cy: 0.58, rx: 0.18, ry: 0.14, colour: CRUST, score: true },
      { cx: 0.77, cy: 0.63, rx: 0.16, ry: 0.12, colour: DARK, score: true },
    ],
  },
  fx_buns: {
    width: 1200,
    height: 900,
    top: [236, 228, 214],
    bottom: [210, 196, 178],
    bench: [70, 70, 74],
    blobs: [0, 1, 2, 3, 4, 5].map((i) => ({
      cx: 0.2 + (i % 3) * 0.3,
      cy: 0.42 + Math.floor(i / 3) * 0.3,
      rx: 0.12,
      ry: 0.11,
      colour: BUN,
    })),
  },
  fx_baker: {
    width: 900,
    height: 1200,
    top: [240, 232, 222],
    bottom: [204, 190, 170],
    bench: [150, 110, 76],
    blobs: [
      { cx: 0.5, cy: 0.3, rx: 0.16, ry: 0.12, colour: [232, 196, 160] },
      { cx: 0.5, cy: 0.74, rx: 0.34, ry: 0.13, colour: PALE },
    ],
  },
  fx_oven_door: {
    width: 1000,
    height: 750,
    top: [58, 56, 60],
    bottom: [30, 28, 30],
    bench: [96, 92, 90],
    blobs: [{ cx: 0.5, cy: 0.5, rx: 0.3, ry: 0.22, colour: [232, 120, 48] }],
  },
  fx_oven_loaves: {
    width: 1000,
    height: 750,
    top: [250, 244, 234],
    bottom: [232, 220, 204],
    bench: [128, 92, 64],
    blobs: [
      { cx: 0.3, cy: 0.6, rx: 0.2, ry: 0.15, colour: CRUST, score: true },
      { cx: 0.72, cy: 0.6, rx: 0.2, ry: 0.15, colour: PALE, score: true },
    ],
  },
};

export const FIXTURE_PICTURE_IDS: readonly string[] = Object.keys(SCENES);

/** A fixed picture's size, for the fixtures' elements. */
export const fixturePictureSize = (id: string) => {
  const s = SCENES[id];
  return s ? { width: s.width, height: s.height } : null;
};

const mix = (a: Rgb, b: Rgb, t: number): Rgb => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
  a[2] + (b[2] - a[2]) * t,
];

function paint(scene: Scene): Uint8Array<ArrayBuffer> {
  const { width: w, height: h } = scene;
  const row = w * 3 + 1;
  const raw = new Uint8Array(row * h);
  const benchAt = 0.7;
  for (let y = 0; y < h; y++) {
    const v = y / h;
    const ground = v < benchAt ? mix(scene.top, scene.bottom, v / benchAt) : scene.bench;
    raw[y * row] = 0;
    for (let x = 0; x < w; x++) {
      let c: Rgb = ground;
      const u = x / w;
      for (const b of scene.blobs) {
        const dx = (u - b.cx) / b.rx;
        const dy = (v - b.cy) / (b.ry * (w / h));
        const d = dx * dx + dy * dy;
        if (d > 1) continue;
        // Lit from the top left, with a soft rim; scored loaves carry three pale cuts.
        const light = Math.max(0, Math.min(1, 0.75 - dx * 0.25 - dy * 0.35 - d * 0.35));
        c = mix(mix(b.colour, [40, 22, 12], 0.35), mix(b.colour, [255, 236, 200], 0.35), light);
        if (b.score && Math.abs(((dx + dy * 0.6) * 3) % 2) < 0.12 && d < 0.6)
          c = mix(c, [236, 206, 160], 0.8);
      }
      const at = y * row + 1 + x * 3;
      raw[at] = c[0];
      raw[at + 1] = c[1];
      raw[at + 2] = c[2];
    }
  }
  return raw;
}

const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

function crc32(bytes: Uint8Array): number {
  let c = 0xffffffff;
  for (const b of bytes) c = CRC_TABLE[(c ^ b) & 0xff]! ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type: string, data: Uint8Array): Uint8Array {
  const out = new Uint8Array(12 + data.length);
  const view = new DataView(out.buffer);
  view.setUint32(0, data.length);
  for (let i = 0; i < 4; i++) out[4 + i] = type.charCodeAt(i);
  out.set(data, 8);
  view.setUint32(8 + data.length, crc32(out.subarray(4, 8 + data.length)));
  return out;
}

async function deflate(bytes: Uint8Array<ArrayBuffer>): Promise<Uint8Array> {
  const stream = new Response(bytes).body!.pipeThrough(new CompressionStream('deflate'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

const kept = new Map<string, Promise<Uint8Array>>();

/** A fixed picture's PNG bytes, or null for an id the fixtures don't place. */
export function fixturePicture(id: string): Promise<Uint8Array> | null {
  const scene = SCENES[id];
  if (!scene) return null;
  let png = kept.get(id);
  if (!png) {
    png = (async () => {
      const header = new Uint8Array(13);
      const view = new DataView(header.buffer);
      view.setUint32(0, scene.width);
      view.setUint32(4, scene.height);
      header[8] = 8; // bit depth
      header[9] = 2; // truecolour
      const parts = [
        new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]),
        chunk('IHDR', header),
        chunk('IDAT', await deflate(paint(scene))),
        chunk('IEND', new Uint8Array()),
      ];
      const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
      let at = 0;
      for (const p of parts) {
        out.set(p, at);
        at += p.length;
      }
      return out;
    })();
    kept.set(id, png);
  }
  return png;
}
