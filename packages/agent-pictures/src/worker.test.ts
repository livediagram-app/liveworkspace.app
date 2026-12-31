import { beforeEach, describe, expect, it, vi } from 'vitest';
import { shrinkWebp } from './shrink/webp';
import { nodeRenderer } from './testing/node-tools';
import { drawSvg as inNode } from './testing/node-worker';
import { fixture } from './testing/pictures';

// The Worker entry hands the tools what wrangler bundles: the shared renderer, and libwebp's decoder as a compiled
// module. Node cannot import a `.wasm` as a Worker does, so the module is stood in for and seen to arrive.

vi.mock('@jsquash/webp/codec/dec/webp_dec.wasm', () => ({ default: 'compiled-webp' }));
vi.mock('@liveworkspace/render-png/worker', async () => ({
  workerPngRenderer: (await import('./testing/node-tools')).nodeRenderer,
}));
vi.mock('./shrink/webp', async (original) => {
  const real = await original<typeof import('./shrink/webp')>();
  return { shrinkWebp: vi.fn(real.shrinkWebp) };
});

import { contactSheet, drawSvg } from './worker';

const SVG = new TextEncoder().encode(
  '<svg xmlns="http://www.w3.org/2000/svg"><text y="20" font-family="Lora">a</text></svg>',
);

describe('the pictures’ tools in a Worker', () => {
  beforeEach(() => vi.mocked(shrinkWebp).mockResolvedValue(null));

  it('decodes a WebP with the bundled decoder', async () => {
    const sheet = await contactSheet([{ name: 'a.webp', width: 1, height: 1 }], async () =>
      fixture('clear.webp'),
    );
    expect(vi.mocked(shrinkWebp).mock.calls[0]?.[3]).toBe('compiled-webp');
    expect(sheet.notDrawn).toHaveLength(1);
  });

  it('draws an SVG with the shared renderer and the fonts given', async () => {
    const drawn = vi.spyOn(nodeRenderer, 'renderPng');
    const font = new Uint8Array(4);
    const { width } = await drawSvg(SVG, 32, async () => new Map([['Lora', [font]]]));
    expect(width).toBeLessThanOrEqual(32);
    expect(drawn.mock.calls[0]?.[3]).toEqual([font]);
    expect((await inNode(SVG, 32)).notes.join()).toContain('Lora');
  });
});
