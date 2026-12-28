import { PHOTO_TILE, type Photo } from '@livedesign/photo-engine';
import { describe, expect, it } from 'vitest';
import { GlCompositor } from './gl-compositor';

// A context that answers every call, noting the textures it is told to delete.
function standIn() {
  const deleted: object[] = [];
  const gl = new Proxy<Record<string, unknown>>(
    {},
    {
      get: (_t, name) => {
        if (name === 'deleteTexture') return (t: object) => void deleted.push(t);
        return () => ({});
      },
    },
  );
  const canvas = { getContext: () => gl, addEventListener: () => {} };
  return { canvas: canvas as unknown as HTMLCanvasElement, deleted };
}

type Tiles = {
  frame: number;
  tileBytes: number;
  tileTexture(key: string, tile: string, data: Uint8ClampedArray, channels: 1 | 4): object;
  evict(): void;
};

const COLOUR = PHOTO_TILE * PHOTO_TILE * 4 * 1.34;

describe('the memory the tile textures take', () => {
  it('counts a tile once however often it is uploaded again, and gives it back when forgotten', () => {
    const { canvas, deleted } = standIn();
    const c = new GlCompositor(canvas, COLOUR * 10);
    const tiles = c as unknown as Tiles;
    const first = tiles.tileTexture('a', '0,0', new Uint8ClampedArray(4), 4);
    for (let stroke = 0; stroke < 50; stroke++) {
      tiles.frame++;
      c.invalidate('a', ['0,0']);
      expect(tiles.tileTexture('a', '0,0', new Uint8ClampedArray(4), 4)).toBe(first);
    }
    expect(tiles.tileBytes).toBe(COLOUR);
    // A mask's tile is a quarter of a colour one.
    tiles.tileTexture('a:mask', '0,0', new Uint8ClampedArray(1), 1);
    expect(tiles.tileBytes).toBeCloseTo(COLOUR * 1.25);
    tiles.evict();
    expect(deleted).toEqual([]);
    c.forget('a:mask');
    c.forget('a');
    expect(tiles.tileBytes).toBeCloseTo(0);
    expect(deleted).toHaveLength(2);
  });

  it('drops the least recently drawn tiles once over its budget, never one of this frame', () => {
    const { canvas, deleted } = standIn();
    const c = new GlCompositor(canvas, COLOUR * 2.6);
    const tiles = c as unknown as Tiles;
    const made = ['0,0', '1,0', '2,0'].map((tile) => {
      tiles.frame++;
      return tiles.tileTexture('a', tile, new Uint8ClampedArray(4), 4);
    });
    tiles.evict();
    expect(deleted).toEqual([made[0]]);
    expect(tiles.tileBytes).toBeCloseTo(COLOUR * 2);
  });

  it('gives back an adjustment’s table once its layer is gone from the photo, and keeps the rest', () => {
    const { canvas, deleted } = standIn();
    const c = new GlCompositor(canvas, COLOUR * 10);
    const tables = (c as unknown as { tables: Map<string, { tex: object }> }).tables;
    const [kept, gone] = [{ kept: true }, { gone: true }];
    tables.set('kept', { tex: kept });
    tables.set('gone', { tex: gone });
    const photo = {
      width: 4,
      height: 4,
      layers: [{ id: 'kept', layerKind: 'adjustment', visible: false }],
    } as unknown as Photo;
    c.render(
      photo,
      { layer: () => undefined, mask: () => undefined },
      { x: 0, y: 0, width: 4, height: 4 },
      4,
      4,
    );
    expect([...tables.keys()]).toEqual(['kept']);
    expect(deleted).toContain(gone);
    expect(deleted).not.toContain(kept);
  });
});
