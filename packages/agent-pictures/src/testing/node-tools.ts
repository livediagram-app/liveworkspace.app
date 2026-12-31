// The real renderer and the real WebP decoder in Node, for tests and for looking at what they draw: what ./worker.ts
// binds in a Worker. `wasmPeakBytes` is what both hold of WebAssembly memory, which only grows.
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { createPngRenderer } from '@liveworkspace/render-png';
import type { WebpShrinker } from '../shrink';
import { shrinkWebp } from '../shrink/webp';

const require = createRequire(import.meta.url);

// resvg is render-png's own dependency.
const renderPngRequire = createRequire(require.resolve('@liveworkspace/render-png'));

let resvgMemory: WebAssembly.Memory | undefined;
const instantiate = WebAssembly.instantiate.bind(WebAssembly);
WebAssembly.instantiate = (async (...args: Parameters<typeof WebAssembly.instantiate>) => {
  const made = (await instantiate(...args)) as
    WebAssembly.Instance | { instance: WebAssembly.Instance };
  const instance = 'instance' in made ? made.instance : made;
  resvgMemory = instance.exports.memory as WebAssembly.Memory;
  return made;
}) as typeof WebAssembly.instantiate;

export const nodeRenderer = createPngRenderer({
  wasm: () => readFile(renderPngRequire.resolve('@resvg/resvg-wasm/index_bg.wasm')),
  font: () => readFile(require.resolve('@liveworkspace/render-png/fonts/Inter-Regular.ttf')),
  bold: () => readFile(require.resolve('@liveworkspace/render-png/fonts/Inter-Bold.otf')),
});

let webpPeak = 0;
let webpWasm: Promise<WebAssembly.Module> | undefined;
export const nodeWebp: WebpShrinker = async (bytes, size, to) => {
  webpWasm ??= readFile(require.resolve('@jsquash/webp/codec/dec/webp_dec.wasm')).then(
    (b) => new WebAssembly.Module(new Uint8Array(b)),
  );
  let memory: WebAssembly.Memory | undefined;
  const small = await shrinkWebp(bytes, size, to, await webpWasm, (m) => (memory = m));
  webpPeak = Math.max(webpPeak, memory?.buffer.byteLength ?? 0);
  return small;
};

export const wasmPeakBytes = () => ({
  resvg: resvgMemory?.buffer.byteLength ?? 0,
  webp: webpPeak,
});
