import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { describe, expect, it } from 'vitest';
import { createPngRenderer } from './index';
import { pictureSvg } from './picture';

// liveworkspace/docs/specs/021-mcp/mcp.md "Seeing a picture": a picture drawn down to a long edge.
const require = createRequire(import.meta.url);
const renderer = createPngRenderer({
  wasm: () => readFile(require.resolve('@resvg/resvg-wasm/index_bg.wasm')),
  font: async () =>
    new Uint8Array(await readFile(new URL('../fonts/Inter-Regular.ttf', import.meta.url))),
  bold: async () =>
    new Uint8Array(await readFile(new URL('../fonts/Inter-Bold.otf', import.meta.url))),
});

describe('pictureSvg', () => {
  it('states the picture’s size and carries its bytes', () => {
    const svg = pictureSvg(new Uint8Array([1, 2, 3]), 'image/png', 30, 20);
    expect(svg).toContain('width="30" height="20"');
    expect(svg).toContain('href="data:image/png;base64,AQID"');
  });

  it('carries a picture larger than one chunk whole', () => {
    const bytes = new Uint8Array(0x8000 * 2 + 5).fill(65);
    const svg = pictureSvg(bytes, 'image/jpeg', 1, 1);
    const data = svg.slice(svg.indexOf('base64,') + 7, svg.indexOf('"/>'));
    expect(atob(data).length).toBe(bytes.length);
  });

  it('is drawn down to a PNG of the long edge asked for', async () => {
    const big = await renderer.renderPng(
      '<svg xmlns="http://www.w3.org/2000/svg" width="3200" height="2000"><rect width="3200" height="2000" fill="#3a7"/></svg>',
    );
    const drawn = await renderer.renderPng(pictureSvg(big.png, 'image/png', 3200, 2000), 1, 1600);
    expect([drawn.width, drawn.height]).toEqual([1600, 1000]);
    expect(drawn.png.byteLength).toBeGreaterThan(0);
  });
});
