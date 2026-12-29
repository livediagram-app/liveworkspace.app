import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

// The service as wrangler bundles it, not as vitest loads its files one by one. Its share card imports
// @liveworkspace/render-png lazily, which reaches @liveworkspace/media's orientation.ts too, and wrangler's esbuild
// then wrapped that file in an initialiser its static importers never ran: in the Worker every JPEG upload was
// refused as malformed_jpeg while each file's own tests passed (packages/media/src/orientation.ts says why).
// Built with the esbuild wrangler itself carries, from the worker's real entry, so a bundling difference shows here.
type Bundled = {
  stripJpegMetadata: (input: ArrayBuffer) => ArrayBuffer;
  jpegOrientation: (bytes: Uint8Array) => number;
};

const ENTRY = `import worker from './index';
export { worker };
export { stripJpegMetadata } from './jpeg-strip';
export { jpegOrientation } from '@liveworkspace/media';
`;

let dir = '';
let bundled: Bundled;

beforeAll(async () => {
  const fromWrangler = createRequire(
    createRequire(import.meta.url).resolve('wrangler/package.json'),
  );
  const esbuild = fromWrangler('esbuild') as typeof import('esbuild');
  dir = mkdtempSync(join(tmpdir(), 'media-bundle-'));
  const out = join(dir, 'worker.mjs');
  const result = await esbuild.build({
    stdin: { contents: ENTRY, resolveDir: new URL('.', import.meta.url).pathname, loader: 'ts' },
    bundle: true,
    format: 'esm',
    platform: 'neutral',
    conditions: ['workerd', 'worker', 'browser'],
    mainFields: ['module', 'main'],
    loader: { '.ttf': 'binary', '.otf': 'binary', '.wasm': 'binary' },
    write: false,
    logLevel: 'silent',
  });
  writeFileSync(out, result.outputFiles[0]!.contents);
  bundled = (await import(/* @vite-ignore */ pathToFileURL(out).href)) as Bundled;
}, 60_000);

afterAll(() => {
  if (dir) rmSync(dir, { recursive: true, force: true });
});

describe('the bundled media service', () => {
  it('strips a JPEG and keeps its Orientation', () => {
    const file = readFileSync(new URL('./fixtures/portrait-exif.jpg', import.meta.url).pathname);
    const out = new Uint8Array(bundled.stripJpegMetadata(new Uint8Array(file).buffer));
    expect(out.byteLength).toBeGreaterThan(0);
    expect(out.byteLength).toBeLessThan(file.byteLength);
    expect(bundled.jpegOrientation(out)).toBe(6);
  });
});
